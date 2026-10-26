from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from users.models import EmailVerificationCode

User = get_user_model()


class AuthAPITests(TestCase):
    """Test suite for DevTrack JWT Authentication, Email Verification, and Registration APIs."""

    def setUp(self):
        self.client = APIClient()
        self.register_url = reverse('auth_register')
        self.token_url = reverse('token_obtain_pair')
        self.refresh_url = reverse('token_refresh')
        self.verify_url = reverse('auth_verify_email')
        self.resend_url = reverse('auth_resend_verification')

        self.user_data = {
            'username': 'devuser',
            'email': 'developer@devtrack.io',
            'password': 'StrongPassword123!',
        }
        self.user = User.objects.create_user(**self.user_data)
        self.user.is_email_verified = True
        self.user.save(update_fields=['is_email_verified'])

    def test_user_registration_success(self):
        """Verify successful user registration triggers verification code and requires email verification."""
        payload = {
            'username': 'newdeveloper',
            'email': 'newdev@devtrack.io',
            'password': 'SecurePassword123!',
        }
        response = self.client.post(self.register_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data.get('needs_verification'))
        self.assertNotIn('access', response.data)
        self.assertIn('user', response.data)
        self.assertEqual(response.data['user']['email'], payload['email'])
        self.assertEqual(response.data['user']['username'], payload['username'])
        self.assertFalse(response.data['user']['is_email_verified'])

        # Verify a 6-digit code was created in database
        code_exists = EmailVerificationCode.objects.filter(
            user__email=payload['email'],
            is_used=False,
        ).exists()
        self.assertTrue(code_exists)

    def test_user_registration_duplicate_email_fails(self):
        """Verify that registering with an existing email returns 400 Bad Request."""
        payload = {
            'username': 'unique_user',
            'email': self.user_data['email'],
            'password': 'ValidPassword123!',
        }
        response = self.client.post(self.register_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.data)

    def test_user_registration_short_password_fails(self):
        """Verify that registering with a short password (< 8 chars) fails."""
        payload = {
            'username': 'shortpassuser',
            'email': 'short@devtrack.io',
            'password': '123',
        }
        response = self.client.post(self.register_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', response.data)

    def test_obtain_token_pair_success(self):
        """Verify that valid credentials return access and refresh JWT tokens."""
        payload = {
            'username': self.user_data['username'],
            'password': self.user_data['password'],
        }
        response = self.client.post(self.token_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)

    def test_obtain_token_pair_invalid_credentials_fails(self):
        """Verify that invalid password returns 401 Unauthorized."""
        payload = {
            'username': self.user_data['username'],
            'password': 'WrongPassword!',
        }
        response = self.client.post(self.token_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_refresh_token_success(self):
        """Verify that a valid refresh token generates a new access token."""
        # 1. Obtain token pair
        token_response = self.client.post(
            self.token_url,
            {
                'username': self.user_data['username'],
                'password': self.user_data['password'],
            },
            format='json',
        )
        refresh_token = token_response.data['refresh']

        # 2. Request new access token with refresh token
        refresh_response = self.client.post(
            self.refresh_url,
            {'refresh': refresh_token},
            format='json',
        )

        self.assertEqual(refresh_response.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_response.data)

    def test_refresh_token_invalid_fails(self):
        """Verify that an invalid refresh token returns 401 Unauthorized."""
        response = self.client.post(
            self.refresh_url,
            {'refresh': 'invalid.token.value'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_unverified_user_cannot_login(self):
        """Verify that an unverified user cannot log in and receives needs_verification flag."""
        unverified_user = User.objects.create_user(
            username='pendinguser',
            email='pending@devtrack.io',
            password='TestPassword123!',
            is_email_verified=False,
        )

        payload = {
            'username': unverified_user.username,
            'password': 'TestPassword123!',
        }
        response = self.client.post(self.token_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertTrue(response.data.get('needs_verification'))
        self.assertEqual(response.data.get('email'), 'pending@devtrack.io')

    def test_verify_email_success(self):
        """Verify that submitting a valid code marks email verified and returns JWT tokens."""
        pending_user = User.objects.create_user(
            username='verifyuser',
            email='verify@devtrack.io',
            password='TestPassword123!',
            is_email_verified=False,
        )
        code_obj = EmailVerificationCode.generate_code(pending_user)

        payload = {
            'email': pending_user.email,
            'code': code_obj.code,
        }
        response = self.client.post(self.verify_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertTrue(response.data['user']['is_email_verified'])

        pending_user.refresh_from_db()
        self.assertTrue(pending_user.is_email_verified)

    def test_verify_email_invalid_code_fails(self):
        """Verify that submitting an incorrect code returns 400 Bad Request."""
        pending_user = User.objects.create_user(
            username='badcodeuser',
            email='badcode@devtrack.io',
            password='TestPassword123!',
            is_email_verified=False,
        )
        EmailVerificationCode.generate_code(pending_user)

        payload = {
            'email': pending_user.email,
            'code': '000000',
        }
        response = self.client.post(self.verify_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('detail', response.data)

    def test_verify_email_does_not_issue_tokens_for_verified_account(self):
        """Regression: an arbitrary code must never return tokens for an already-verified user."""
        response = self.client.post(
            self.verify_url,
            {'email': self.user.email, 'code': '000000'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertNotIn('access', response.data)
        self.assertNotIn('refresh', response.data)

    def test_verify_email_unknown_email_matches_invalid_code_response(self):
        """Unknown emails return the same 400 as wrong codes to avoid account enumeration."""
        response = self.client.post(
            self.verify_url,
            {'email': 'nobody@devtrack.io', 'code': '123456'},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_verify_email_code_burned_after_max_failed_attempts(self):
        """After too many wrong guesses the code is invalidated, even if the correct one follows."""
        pending_user = User.objects.create_user(
            username='bruteuser',
            email='brute@devtrack.io',
            password='TestPassword123!',
            is_email_verified=False,
        )
        code_obj = EmailVerificationCode.generate_code(pending_user)
        wrong_code = '100000' if code_obj.code != '100000' else '100001'

        for _ in range(EmailVerificationCode.MAX_FAILED_ATTEMPTS):
            self.client.post(
                self.verify_url,
                {'email': pending_user.email, 'code': wrong_code},
                format='json',
            )

        response = self.client.post(
            self.verify_url,
            {'email': pending_user.email, 'code': code_obj.code},
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        pending_user.refresh_from_db()
        self.assertFalse(pending_user.is_email_verified)

    def test_register_with_invite_token_for_different_email_requires_verification(self):
        """Regression: an invite token only skips verification for the invited email address."""
        from datetime import timedelta

        from django.utils import timezone

        from projects.models import Project, ProjectInvitation

        project = Project.objects.create(name='Invite Project', owner=self.user)
        ProjectInvitation.objects.create(
            project=project,
            inviter=self.user,
            email='invited@devtrack.io',
            token='invite-token-123',
            expires_at=timezone.now() + timedelta(days=1),
        )

        response = self.client.post(
            self.register_url,
            {
                'username': 'eve',
                'email': 'eve@devtrack.io',
                'password': 'SuperSecret123!',
                'invite_token': 'invite-token-123',
            },
            format='json',
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data['needs_verification'])
        self.assertNotIn('access', response.data)
        eve = User.objects.get(username='eve')
        self.assertFalse(eve.is_email_verified)
        self.assertFalse(project.memberships.filter(user=eve).exists())

    def test_login_endpoint_is_rate_limited(self):
        """Repeated login attempts from one client are throttled with 429."""
        from rest_framework.settings import api_settings

        limit = int(api_settings.DEFAULT_THROTTLE_RATES['auth'].split('/')[0])
        payload = {'username': self.user_data['username'], 'password': 'wrong-password'}

        for _ in range(limit):
            response = self.client.post(self.token_url, payload, format='json')
            self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

        response = self.client.post(self.token_url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    def test_resend_verification_cooldown(self):
        """Verify that resending verification codes enforces a 60-second cooldown."""
        pending_user = User.objects.create_user(
            username='cooldownuser',
            email='cooldown@devtrack.io',
            password='TestPassword123!',
            is_email_verified=False,
        )
        # 1. First code generated
        EmailVerificationCode.generate_code(pending_user)

        # 2. Immediate request to resend should trigger 429 Too Many Requests
        response = self.client.post(self.resend_url, {'email': pending_user.email}, format='json')
        self.assertEqual(response.status_code, status.HTTP_429_TOO_MANY_REQUESTS)

