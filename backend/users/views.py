import json
import logging
import re
import secrets
import smtplib
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle, ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import EmailVerificationCode
from .serializers import (
    CustomTokenObtainPairSerializer,
    GitHubAuthSerializer,
    GoogleAuthSerializer,
    RegisterSerializer,
    ResendVerificationSerializer,
    UserSerializer,
    VerifyEmailSerializer,
)

logger = logging.getLogger(__name__)

User = get_user_model()

# Strict per-IP limit for unauthenticated credential endpoints (see THROTTLE_AUTH_RATE)
AUTH_THROTTLE_CLASSES = (AnonRateThrottle, ScopedRateThrottle)


def mark_email_verified_by_oauth(user):
    """
    Marks an existing account as verified after an OAuth provider proved email ownership.
    A password set on a still-unverified account was never proven to belong to the email
    owner, so it is discarded to prevent account pre-hijacking.
    """
    if user.is_email_verified:
        return
    user.is_email_verified = True
    user.set_unusable_password()
    user.save(update_fields=['is_email_verified', 'password'])
    EmailVerificationCode.objects.filter(user=user, is_used=False).update(is_used=True)


def verify_google_id_token(id_token: str) -> dict:
    """
    Verifies a Google ID token against Google's tokeninfo endpoint.
    Returns token payload dictionary or raises ValueError.
    """
    url = f"https://oauth2.googleapis.com/tokeninfo?id_token={urllib.parse.quote(id_token)}"
    req = urllib.request.Request(url, headers={'User-Agent': 'DevTrack-Backend'})
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            if response.status != 200:
                raise ValueError("Invalid Google authentication token.")
            return json.loads(response.read().decode('utf-8'))
    except urllib.error.HTTPError as e:
        error_content = e.read().decode('utf-8', errors='ignore')
        raise ValueError(f"Google token verification failed: {error_content}")
    except urllib.error.URLError as e:
        raise ValueError(f"Error contacting Google authentication service: {e!s}")


def exchange_google_code(code: str, redirect_uri: str = '') -> dict:
    """
    Exchanges an OAuth2 authorization code with Google token endpoint.
    """
    token_url = "https://oauth2.googleapis.com/token"
    callback_url = redirect_uri or getattr(settings, 'GOOGLE_CALLBACK_URL', '')
    payload = urllib.parse.urlencode({
        'code': code,
        'client_id': getattr(settings, 'GOOGLE_CLIENT_ID', ''),
        'client_secret': getattr(settings, 'GOOGLE_CLIENT_SECRET', ''),
        'redirect_uri': callback_url,
        'grant_type': 'authorization_code',
    }).encode('utf-8')

    req = urllib.request.Request(
        token_url,
        data=payload,
        headers={
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'DevTrack-Backend',
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            data = json.loads(response.read().decode('utf-8'))
            id_token = data.get('id_token')
            if not id_token:
                raise ValueError("Google did not return an id_token in exchange response.")
            return verify_google_id_token(id_token)
    except urllib.error.HTTPError as e:
        error_content = e.read().decode('utf-8', errors='ignore')
        raise ValueError(f"Google authorization code exchange failed: {error_content}")
    except urllib.error.URLError as e:
        raise ValueError(f"Error contacting Google token endpoint: {e!s}")


def get_or_create_google_user(payload: dict):
    """
    Finds or creates a DevTrack user linked to the verified Google email.
    Safely handles concurrent requests using transaction.atomic() and IntegrityError fallback.
    """
    email = payload.get('email', '').strip().lower()
    if not email:
        raise ValueError("Google profile did not provide an email address.")

    if str(payload.get('email_verified', '')).lower() != 'true':
        raise ValueError("Your Google account email address is not verified.")

    user = User.objects.filter(email__iexact=email).first()
    if user:
        mark_email_verified_by_oauth(user)
        return user, False

    # Derive unique username from email
    base_username = email.split('@')[0].strip()
    sanitized_username = re.sub(r'[^a-zA-Z0-9_]', '_', base_username) or 'google_user'

    name = payload.get('name', '')
    first_name = ''
    last_name = ''
    if name:
        name_parts = name.split(None, 1)
        first_name = name_parts[0][:30]
        if len(name_parts) > 1:
            last_name = name_parts[1][:30]

    candidate_username = sanitized_username
    suffix = 1
    while User.objects.filter(username__iexact=candidate_username).exists():
        candidate_username = f"{sanitized_username}_{suffix}"
        suffix += 1

    # Retry loop in case of concurrent insert of same email or username
    for _ in range(5):
        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    username=candidate_username,
                    email=email,
                    password=None,
                    is_email_verified=True,
                    first_name=first_name,
                    last_name=last_name,
                )
                user.set_unusable_password()
                user.save(update_fields=['password'])
                return user, True
        except IntegrityError:
            # Check if user with this email was created concurrently
            user = User.objects.filter(email__iexact=email).first()
            if user:
                return user, False
            # Username collision happened concurrently with another user
            candidate_username = f"{sanitized_username}_{uuid.uuid4().hex[:6]}"

    # Fallback check
    user = User.objects.filter(email__iexact=email).first()
    if user:
        return user, False

    raise IntegrityError("Could not create Google user due to repeated concurrency conflicts.")


def exchange_github_code(code: str, redirect_uri: str = '') -> dict:
    """
    Exchanges a GitHub OAuth authorization code for an access token and fetches user profile.
    """
    client_id = getattr(settings, 'GITHUB_CLIENT_ID', '').strip()
    client_secret = getattr(settings, 'GITHUB_CLIENT_SECRET', '').strip()
    callback_url = redirect_uri or getattr(settings, 'GITHUB_CALLBACK_URL', '').strip()

    token_url = "https://github.com/login/oauth/access_token"
    token_payload = urllib.parse.urlencode({
        'client_id': client_id,
        'client_secret': client_secret,
        'code': code,
        'redirect_uri': callback_url,
    }).encode('utf-8')

    token_req = urllib.request.Request(
        token_url,
        data=token_payload,
        headers={
            'Content-Type': 'application/x-www-form-urlencoded',
            'Accept': 'application/json',
            'User-Agent': 'DevTrack-Backend',
        },
    )

    try:
        with urllib.request.urlopen(token_req, timeout=10) as response:
            token_data = json.loads(response.read().decode('utf-8'))
    except urllib.error.URLError as e:
        raise ValueError(f"Error contacting GitHub token endpoint: {e!s}")
    except json.JSONDecodeError as e:
        raise ValueError(f"Invalid JSON response from GitHub token endpoint: {e!s}")

    if 'error' in token_data:
        raise ValueError(token_data.get('error_description', 'Failed to exchange GitHub authorization code.'))

    access_token = token_data.get('access_token')
    if not access_token:
        raise ValueError("GitHub did not provide an access token in response.")

    # Fetch user profile
    user_url = "https://api.github.com/user"
    user_req = urllib.request.Request(
        user_url,
        headers={
            'Authorization': f'Bearer {access_token}',
            'Accept': 'application/json',
            'User-Agent': 'DevTrack-Backend',
        },
    )

    try:
        with urllib.request.urlopen(user_req, timeout=10) as response:
            user_data = json.loads(response.read().decode('utf-8'))
    except urllib.error.URLError as e:
        raise ValueError(f"Error fetching GitHub profile: {e!s}")
    except json.JSONDecodeError as e:
        raise ValueError(f"Unable to decode GitHub user response: {e!s}")

    # Fetch primary email if not returned in public user profile
    email = (user_data.get('email') or '').strip().lower()
    if not email:
        emails_url = "https://api.github.com/user/emails"
        emails_req = urllib.request.Request(
            emails_url,
            headers={
                'Authorization': f'Bearer {access_token}',
                'Accept': 'application/json',
                'User-Agent': 'DevTrack-Backend',
            },
        )
        try:
            with urllib.request.urlopen(emails_req, timeout=10) as response:
                emails_list = json.loads(response.read().decode('utf-8'))
                if isinstance(emails_list, list):
                    for item in emails_list:
                        if item.get('primary') and item.get('verified'):
                            email = item.get('email', '').strip().lower()
                            break
                    if not email:
                        for item in emails_list:
                            if item.get('verified'):
                                email = item.get('email', '').strip().lower()
                                break
        except urllib.error.URLError as e:
            logger.warning("Failed to fetch GitHub emails: %s", e)
        except json.JSONDecodeError as e:
            logger.warning("Invalid JSON when fetching GitHub emails: %s", e)

    username = user_data.get('login', '').strip()
    if not email and username:
        email = f"{username}@users.noreply.github.com"

    if not email:
        raise ValueError("Could not determine a verified email for this GitHub account.")

    return {
        'email': email,
        'username': username or email.split('@')[0],
        'name': user_data.get('name') or username,
        'github_id': user_data.get('id'),
    }


def get_or_create_github_user(profile: dict):
    """
    Finds or creates a DevTrack user linked to verified GitHub profile.
    Safely handles concurrent requests using transaction.atomic() and IntegrityError fallback.
    """
    email = profile.get('email', '').strip().lower()
    user = User.objects.filter(email__iexact=email).first()
    if user:
        mark_email_verified_by_oauth(user)
        return user, False

    base_username = profile.get('username') or email.split('@')[0]
    sanitized_username = re.sub(r'[^a-zA-Z0-9_]', '_', base_username) or 'github_user'

    name = profile.get('name', '')
    first_name = ''
    last_name = ''
    if name:
        name_parts = name.split(None, 1)
        first_name = name_parts[0][:30]
        if len(name_parts) > 1:
            last_name = name_parts[1][:30]

    candidate_username = sanitized_username
    suffix = 1
    while User.objects.filter(username__iexact=candidate_username).exists():
        candidate_username = f"{sanitized_username}_{suffix}"
        suffix += 1

    for _ in range(5):
        try:
            with transaction.atomic():
                user = User.objects.create_user(
                    username=candidate_username,
                    email=email,
                    password=None,
                    is_email_verified=True,
                    first_name=first_name,
                    last_name=last_name,
                )
                user.set_unusable_password()
                user.save(update_fields=['password'])
                return user, True
        except IntegrityError:
            user = User.objects.filter(email__iexact=email).first()
            if user:
                return user, False
            candidate_username = f"{sanitized_username}_{uuid.uuid4().hex[:6]}"

    user = User.objects.filter(email__iexact=email).first()
    if user:
        return user, False

    raise IntegrityError("Could not create GitHub user due to repeated concurrency conflicts.")


def send_verification_email(user, code: str):
    """
    Sends an email verification code to the user's email address.
    """
    subject = f"{code} is your DevTrack verification code"
    message = (
        f"Hi {user.username},\n\n"
        f"Thank you for registering on DevTrack!\n\n"
        f"Your 6-digit email verification code is: {code}\n\n"
        f"This code will expire in 15 minutes. Please enter it in DevTrack to activate your account.\n\n"
        f"If you did not request this code, you can safely ignore this email.\n\n"
        f"— The DevTrack Team"
    )
    html_message = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="margin-bottom: 20px;">
        <h2 style="color: #0f172a; margin: 0; font-size: 22px; font-weight: 700;">DevTrack</h2>
        <span style="color: #64748b; font-size: 13px;">Developer Workspace & Task Tracking</span>
      </div>
      <p style="color: #334155; font-size: 15px; line-height: 1.5; margin-bottom: 16px;">
        Hi <strong>{user.username}</strong>,
      </p>
      <p style="color: #475569; font-size: 14px; line-height: 1.5; margin-bottom: 20px;">
        To activate your account and verify that <strong>{user.email}</strong> belongs to you, enter this 6-digit verification code in DevTrack:
      </p>
      <div style="background-color: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 10px; padding: 18px; text-align: center; margin-bottom: 20px;">
        <span style="font-size: 32px; font-weight: 800; letter-spacing: 6px; color: #2563eb; font-family: monospace;">{code}</span>
      </div>
      <p style="color: #64748b; font-size: 13px; line-height: 1.5; margin-bottom: 8px;">
        This code expires in <strong>15 minutes</strong> and can only be used once.
      </p>
      <p style="color: #94a3b8; font-size: 12px; line-height: 1.5; margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px;">
        If you didn't create an account on DevTrack, please disregard this email.
      </p>
    </div>
    """
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'DevTrack <noreply@devtrack.dev>'),
            recipient_list=[user.email],
            html_message=html_message,
            fail_silently=False,
        )
    except (OSError, RuntimeError, smtplib.SMTPException) as e:
        logger.error(f"Failed to send verification email to {user.email}: {e}")


class CustomTokenObtainPairView(TokenObtainPairView):
    """
    Custom JWT login view that enforces email verification before granting access.
    """

    serializer_class = CustomTokenObtainPairSerializer
    throttle_classes = AUTH_THROTTLE_CLASSES
    throttle_scope = 'auth'


class RegisterView(generics.CreateAPIView):
    """
    API endpoint allowing new users to register.
    Dispatches a 6-digit email verification code and blocks JWT generation until verified.
    """

    permission_classes = (AllowAny,)
    serializer_class = RegisterSerializer
    throttle_classes = AUTH_THROTTLE_CLASSES
    throttle_scope = 'auth'

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        # Check if user registered via an invitation link
        invite_token = request.data.get('invite_token', '').strip()
        if invite_token:
            from projects.models import ProjectInvitation, ProjectMember
            invitation = (
                ProjectInvitation.objects.filter(token=invite_token)
                .select_related('project')
                .first()
            )
            # Only the invited address may skip verification: the token proves inbox access
            # for invitation.email, not for whatever email was submitted.
            if (
                invitation
                and invitation.is_valid
                and invitation.email.lower() == user.email.lower()
            ):
                # 1. Email is verified through receiving and clicking the invite token
                user.is_email_verified = True
                user.save(update_fields=['is_email_verified'])

                # 2. Add as project member
                membership, _ = ProjectMember.objects.get_or_create(
                    project=invitation.project,
                    user=user,
                    defaults={'role': invitation.role},
                )

                # 3. Mark invite as accepted
                invitation.status = ProjectInvitation.STATUS_ACCEPTED
                invitation.save(update_fields=['status'])

                # 4. Generate JWT tokens for direct onboarding
                refresh = RefreshToken.for_user(user)
                return Response(
                    {
                        'user': UserSerializer(user).data,
                        'access': str(refresh.access_token),
                        'refresh': str(refresh),
                        'needs_verification': False,
                        'joined_project': {
                            'id': invitation.project.id,
                            'name': invitation.project.name,
                            'role': membership.role,
                        },
                        'message': f'Account created and joined {invitation.project.name} successfully!',
                    },
                    status=status.HTTP_201_CREATED,
                )

        # Standard registration: dispatch 6-digit verification code
        code_obj = EmailVerificationCode.generate_code(user)
        send_verification_email(user, code_obj.code)

        response_data = {
            'user': UserSerializer(user).data,
            'needs_verification': True,
            'message': 'Registration successful. A 6-digit verification code has been sent to your email.',
        }
        if settings.DEBUG and 'console' in getattr(settings, 'EMAIL_BACKEND', ''):
            logger.info("[DEV CONSOLE EMAIL] Verification code for %s: %s", user.email, code_obj.code)
            response_data['dev_code'] = code_obj.code
        return Response(response_data, status=status.HTTP_201_CREATED)


class VerifyEmailView(APIView):
    """
    API endpoint for verifying an email verification code and activating the account.
    Upon successful verification, returns JWT access and refresh tokens.
    """

    permission_classes = (AllowAny,)
    throttle_classes = AUTH_THROTTLE_CLASSES
    throttle_scope = 'auth'

    def post(self, request, *args, **kwargs):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email'].strip().lower()
        code = serializer.validated_data['code'].strip()

        invalid_response = Response(
            {'detail': 'Invalid or expired verification code. Please request a new code.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

        # Unknown emails get the same response as wrong codes to avoid account enumeration
        user = User.objects.filter(email__iexact=email).first()
        if not user:
            return invalid_response

        # Never issue tokens without a valid code, even for already-verified accounts
        if user.is_email_verified:
            return Response(
                {'detail': 'This email address is already verified. Please log in.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        verification = EmailVerificationCode.objects.filter(
            user=user,
            is_used=False,
            expires_at__gte=timezone.now(),
        ).first()

        if not verification:
            return invalid_response

        if not secrets.compare_digest(verification.code, code):
            verification.failed_attempts += 1
            if verification.failed_attempts >= EmailVerificationCode.MAX_FAILED_ATTEMPTS:
                verification.is_used = True
            verification.save(update_fields=['failed_attempts', 'is_used'])
            return invalid_response

        verification.is_used = True
        verification.save(update_fields=['is_used'])

        user.is_email_verified = True
        user.save(update_fields=['is_email_verified'])

        refresh = RefreshToken.for_user(user)
        return Response({
            'user': UserSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'message': 'Email verified successfully! Welcome to DevTrack.',
        }, status=status.HTTP_200_OK)


class ResendVerificationView(APIView):
    """
    API endpoint for resending a fresh verification code.
    Enforces a 60-second cooldown per user to prevent spam.
    """

    permission_classes = (AllowAny,)
    throttle_classes = AUTH_THROTTLE_CLASSES
    throttle_scope = 'auth'

    def post(self, request, *args, **kwargs):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data['email'].strip().lower()
        user = User.objects.filter(email__iexact=email).first()
        if not user:
            return Response(
                {'message': 'If an account exists with this email, a verification code was sent.'},
                status=status.HTTP_200_OK,
            )

        if user.is_email_verified:
            return Response(
                {'detail': 'This email address is already verified.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Rate limit: 60 seconds
        recent = EmailVerificationCode.objects.filter(
            user=user,
            created_at__gte=timezone.now() - timedelta(seconds=60),
        ).exists()
        if recent:
            return Response(
                {'detail': 'Please wait 60 seconds before requesting another verification code.'},
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        code_obj = EmailVerificationCode.generate_code(user)
        send_verification_email(user, code_obj.code)

        response_data = {
            'message': 'A new 6-digit verification code has been sent to your email.',
        }
        if settings.DEBUG and 'console' in getattr(settings, 'EMAIL_BACKEND', ''):
            logger.info("[DEV CONSOLE EMAIL] Resent verification code for %s: %s", user.email, code_obj.code)
            response_data['dev_code'] = code_obj.code

        return Response(response_data, status=status.HTTP_200_OK)


class GoogleAuthView(APIView):
    """
    API endpoint for Google OAuth authentication.
    Accepts id_token or authorization code, verifies with Google, and returns JWT tokens.
    """

    permission_classes = (AllowAny,)
    throttle_classes = AUTH_THROTTLE_CLASSES
    throttle_scope = 'auth'
    serializer_class = GoogleAuthSerializer

    def post(self, request, *args, **kwargs):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        id_token = serializer.validated_data.get('id_token') or serializer.validated_data.get('credential')
        code = serializer.validated_data.get('code')
        redirect_uri = serializer.validated_data.get('redirect_uri')

        try:
            if id_token:
                google_payload = verify_google_id_token(id_token)
            else:
                google_payload = exchange_google_code(code, redirect_uri)

            # Check client ID if present in token aud and configured in settings
            configured_client_id = getattr(settings, 'GOOGLE_CLIENT_ID', '').strip()
            aud = google_payload.get('aud', '')
            if configured_client_id and aud and aud != configured_client_id:
                return Response(
                    {'detail': 'Google token aud mismatch. Invalid client application.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user, created = get_or_create_google_user(google_payload)
            refresh = RefreshToken.for_user(user)

            return Response({
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'is_new_user': created,
                'message': 'Google authentication successful.',
            }, status=status.HTTP_200_OK)

        except IntegrityError as e:
            logger.error("Database conflict during Google authentication: %s", e)
            return Response(
                {'detail': 'A database conflict occurred during authentication. Please try signing in again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except urllib.error.URLError as e:
            return Response(
                {'detail': f'An unexpected network error occurred during Google authentication: {e!s}'},
                status=status.HTTP_502_BAD_GATEWAY,
            )


class GoogleAuthUrlView(APIView):
    """
    Returns the Google OAuth 2.0 authorization URL for redirect-based login.
    """

    permission_classes = (AllowAny,)

    def get(self, request, *args, **kwargs):
        client_id = getattr(settings, 'GOOGLE_CLIENT_ID', '').strip()
        redirect_uri = (request.query_params.get('redirect_uri') or getattr(settings, 'GOOGLE_CALLBACK_URL', 'http://localhost:5173/auth/callback')).strip()
        scope = 'openid email profile'

        auth_url = (
            "https://accounts.google.com/o/oauth2/v2/auth?"
            f"client_id={urllib.parse.quote(client_id)}&"
            f"redirect_uri={urllib.parse.quote(redirect_uri)}&"
            "response_type=code&"
            f"scope={urllib.parse.quote(scope)}&"
            "access_type=offline&"
            "state=google&"
            "prompt=select_account"
        )
        return Response({
            'url': auth_url,
            'client_id': client_id,
            'redirect_uri': redirect_uri,
        }, status=status.HTTP_200_OK)


class GitHubAuthView(APIView):
    """
    API endpoint for GitHub OAuth authentication.
    Accepts authorization code, exchanges with GitHub API, and returns JWT tokens.
    """

    permission_classes = (AllowAny,)
    throttle_classes = AUTH_THROTTLE_CLASSES
    throttle_scope = 'auth'
    serializer_class = GitHubAuthSerializer

    def post(self, request, *args, **kwargs):
        serializer = GitHubAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        code = serializer.validated_data.get('code')
        redirect_uri = serializer.validated_data.get('redirect_uri')

        try:
            profile = exchange_github_code(code, redirect_uri)
            user, created = get_or_create_github_user(profile)
            refresh = RefreshToken.for_user(user)

            return Response({
                'user': UserSerializer(user).data,
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'is_new_user': created,
                'message': 'GitHub authentication successful.',
            }, status=status.HTTP_200_OK)

        except IntegrityError as e:
            logger.error("Database conflict during GitHub authentication: %s", e)
            return Response(
                {'detail': 'A database conflict occurred during authentication. Please try signing in again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except urllib.error.URLError as e:
            return Response(
                {'detail': f'An unexpected network error occurred during GitHub authentication: {e!s}'},
                status=status.HTTP_502_BAD_GATEWAY,
            )


class GitHubAuthUrlView(APIView):
    """
    Returns the GitHub OAuth authorization URL for redirect-based login.
    """

    permission_classes = (AllowAny,)

    def get(self, request, *args, **kwargs):
        client_id = getattr(settings, 'GITHUB_CLIENT_ID', '').strip()
        redirect_uri = (request.query_params.get('redirect_uri') or getattr(settings, 'GITHUB_CALLBACK_URL', 'http://localhost:5173/auth/callback')).strip()
        scope = 'read:user user:email'

        auth_url = (
            "https://github.com/login/oauth/authorize?"
            f"client_id={urllib.parse.quote(client_id)}&"
            f"redirect_uri={urllib.parse.quote(redirect_uri)}&"
            f"scope={urllib.parse.quote(scope)}&"
            "allow_signup=true"
        )
        return Response({
            'url': auth_url,
            'client_id': client_id,
            'redirect_uri': redirect_uri,
        }, status=status.HTTP_200_OK)
