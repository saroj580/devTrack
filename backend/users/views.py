import json
import logging
import re
import urllib.error
import urllib.parse
import urllib.request

logger = logging.getLogger(__name__)

from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import (
    GitHubAuthSerializer,
    GoogleAuthSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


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
    """
    email = payload.get('email', '').strip().lower()
    if not email:
        raise ValueError("Google profile did not provide an email address.")

    user = User.objects.filter(email__iexact=email).first()
    if user:
        return user, False

    # Derive unique username from email
    base_username = email.split('@')[0].strip()
    sanitized_username = re.sub(r'[^a-zA-Z0-9_]', '_', base_username) or 'google_user'

    username = sanitized_username
    suffix = 1
    while User.objects.filter(username__iexact=username).exists():
        username = f"{sanitized_username}_{suffix}"
        suffix += 1

    user = User.objects.create_user(
        username=username,
        email=email,
        password=None,
    )
    user.set_unusable_password()

    name = payload.get('name', '')
    if name:
        name_parts = name.split(None, 1)
        user.first_name = name_parts[0][:30]
        if len(name_parts) > 1:
            user.last_name = name_parts[1][:30]
    user.save()

    return user, True


def exchange_github_code(code: str, redirect_uri: str = '') -> dict:
    """
    Exchanges a GitHub OAuth authorization code for an access token and fetches user profile.
    """
    client_id = getattr(settings, 'GITHUB_CLIENT_ID', '').strip()
    client_secret = getattr(settings, 'GITHUB_CLIENT_SECRET', '').strip()
    callback_url = redirect_uri or getattr(settings, 'GITHUB_CALLBACK_URL', '').strip()

    token_url = "https://github.com/login/oauth/access_token"
    token_params = {
        'client_id': client_id,
        'client_secret': client_secret,
        'code': code,
    }
    if callback_url:
        token_params['redirect_uri'] = callback_url

    token_payload = urllib.parse.urlencode(token_params).encode('utf-8')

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
    """
    email = profile.get('email', '').strip().lower()
    user = User.objects.filter(email__iexact=email).first()
    if user:
        return user, False

    base_username = profile.get('username') or email.split('@')[0]
    sanitized_username = re.sub(r'[^a-zA-Z0-9_]', '_', base_username) or 'github_user'

    username = sanitized_username
    suffix = 1
    while User.objects.filter(username__iexact=username).exists():
        username = f"{sanitized_username}_{suffix}"
        suffix += 1

    user = User.objects.create_user(
        username=username,
        email=email,
        password=None,
    )
    user.set_unusable_password()

    name = profile.get('name', '')
    if name:
        name_parts = name.split(None, 1)
        user.first_name = name_parts[0][:30]
        if len(name_parts) > 1:
            user.last_name = name_parts[1][:30]
    user.save()

    return user, True


class RegisterView(generics.CreateAPIView):
    """
    API endpoint allowing new users to register and receive JWT credentials.
    """

    permission_classes = (AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        refresh = RefreshToken.for_user(user)

        response_data = {
            'user': UserSerializer(user).data,
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'message': 'User registered successfully.',
        }
        return Response(response_data, status=status.HTTP_201_CREATED)


class GoogleAuthView(APIView):
    """
    API endpoint for Google OAuth authentication.
    Accepts id_token or authorization code, verifies with Google, and returns JWT tokens.
    """

    permission_classes = (AllowAny,)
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
        redirect_uri = getattr(settings, 'GITHUB_CALLBACK_URL', 'http://localhost:5173/auth/callback').strip()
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
