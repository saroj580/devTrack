from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

User = get_user_model()


class AuthAPITests(TestCase):
    """Test suite for DevTrack JWT Authentication and Registration APIs."""

    def setUp(self):
        self.client = APIClient()
        self.register_url = reverse('auth_register')
        self.token_url = reverse('token_obtain_pair')
        self.refresh_url = reverse('token_refresh')

        self.user_data = {
            'username': 'devuser',
            'email': 'developer@devtrack.io',
            'password': 'StrongPassword123!',
        }
        self.user = User.objects.create_user(**self.user_data)

    def test_user_registration_success(self):
        """Verify successful user registration and JWT token return."""
        payload = {
            'username': 'newdeveloper',
            'email': 'newdev@devtrack.io',
            'password': 'SecurePassword123!',
        }
        response = self.client.post(self.register_url, payload, format='json')

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn('access', response.data)
        self.assertIn('refresh', response.data)
        self.assertIn('user', response.data)
        self.assertEqual(response.data['user']['email'], payload['email'])
        self.assertEqual(response.data['user']['username'], payload['username'])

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
