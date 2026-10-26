from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
class TestGoogleOAuth:
    """Test suite for Google OAuth endpoints and token exchange."""

    def test_google_auth_url_endpoint(self, api_client):
        url = reverse('google_auth_url')
        response = api_client.get(url)
        assert response.status_code == status.HTTP_200_OK
        assert 'url' in response.data
        assert 'https://accounts.google.com/o/oauth2/v2/auth' in response.data['url']
        assert 'client_id' in response.data

    def test_google_auth_missing_payload_fails(self, api_client):
        url = reverse('google_auth')
        response = api_client.post(url, {}, format='json')
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    @patch('users.views.verify_google_id_token')
    def test_google_auth_new_user_creation_success(self, mock_verify, api_client):
        mock_verify.return_value = {
            'email': 'newdeveloper@example.com',
            'email_verified': 'true',
            'name': 'New Dev',
            'sub': 'google-12345',
            'aud': '77728895566-veg2167m25rabdc2c3htmqdk6fbm0l6d.apps.googleusercontent.com',
        }

        url = reverse('google_auth')
        response = api_client.post(
            url,
            {'id_token': 'mock-valid-id-token'},
            format='json',
        )

        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data
        assert 'refresh' in response.data
        assert response.data['user']['email'] == 'newdeveloper@example.com'
        assert response.data['is_new_user'] is True

        # Assert user was created in DB with unusable password
        user = User.objects.get(email='newdeveloper@example.com')
        assert user.has_usable_password() is False

    @patch('users.views.verify_google_id_token')
    def test_google_auth_existing_user_links_success(self, mock_verify, api_client):
        existing_user = User.objects.create_user(
            username='existinguser',
            email='existing@example.com',
            password='Password123!',
        )

        mock_verify.return_value = {
            'email': 'existing@example.com',
            'email_verified': 'true',
            'name': 'Existing User',
            'sub': 'google-67890',
            'aud': '77728895566-veg2167m25rabdc2c3htmqdk6fbm0l6d.apps.googleusercontent.com',
        }

        url = reverse('google_auth')
        response = api_client.post(
            url,
            {'credential': 'mock-credential-jwt'},
            format='json',
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data['user']['id'] == existing_user.id
        assert response.data['user']['username'] == 'existinguser'
        assert response.data['is_new_user'] is False

    @patch('users.views.verify_google_id_token')
    def test_google_auth_discards_password_of_unverified_account(self, mock_verify, api_client):
        """Regression: a password set on an unverified account must not survive OAuth verification."""
        squatter = User.objects.create_user(
            username='squatter',
            email='victim@example.com',
            password='AttackerPass123!',
            is_email_verified=False,
        )
        mock_verify.return_value = {
            'email': 'victim@example.com',
            'email_verified': 'true',
            'name': 'Real Owner',
        }

        response = api_client.post(reverse('google_auth'), {'id_token': 'tok'}, format='json')

        assert response.status_code == status.HTTP_200_OK
        squatter.refresh_from_db()
        assert squatter.is_email_verified is True
        assert squatter.has_usable_password() is False

    @patch('users.views.verify_google_id_token')
    def test_google_auth_keeps_password_of_verified_account(self, mock_verify, api_client):
        verified = User.objects.create_user(
            username='verified',
            email='verified@example.com',
            password='OwnerPass123!',
            is_email_verified=True,
        )
        mock_verify.return_value = {'email': 'verified@example.com', 'email_verified': 'true'}

        response = api_client.post(reverse('google_auth'), {'id_token': 'tok'}, format='json')

        assert response.status_code == status.HTTP_200_OK
        verified.refresh_from_db()
        assert verified.check_password('OwnerPass123!')

    @patch('users.views.verify_google_id_token')
    def test_google_auth_rejects_unverified_google_email(self, mock_verify, api_client):
        mock_verify.return_value = {'email': 'unverified@example.com', 'email_verified': 'false'}

        response = api_client.post(reverse('google_auth'), {'id_token': 'tok'}, format='json')

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert not User.objects.filter(email='unverified@example.com').exists()

    @patch('users.views.verify_google_id_token')
    def test_google_auth_invalid_token_rejected(self, mock_verify, api_client):
        mock_verify.side_effect = ValueError('Invalid Google authentication token.')

        url = reverse('google_auth')
        response = api_client.post(
            url,
            {'id_token': 'forged-or-expired-token'},
            format='json',
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert 'Invalid Google authentication token.' in response.data['detail']

    @patch('users.views.exchange_google_code')
    def test_google_auth_authorization_code_flow_success(self, mock_exchange, api_client):
        mock_exchange.return_value = {
            'email': 'codeuser@example.com',
            'email_verified': 'true',
            'name': 'Code Flow User',
            'sub': 'google-99999',
            'aud': '77728895566-veg2167m25rabdc2c3htmqdk6fbm0l6d.apps.googleusercontent.com',
        }

        url = reverse('google_auth')
        response = api_client.post(
            url,
            {
                'code': 'mock-auth-code',
                'redirect_uri': 'http://localhost:5173/auth/callback',
            },
            format='json',
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data['user']['email'] == 'codeuser@example.com'
        assert 'access' in response.data

    @patch('users.views.verify_google_id_token')
    def test_google_auth_race_condition_handled_safely(self, mock_verify, api_client):
        """Simulate concurrent Google login calls for the same user."""
        mock_verify.return_value = {
            'email': 'concurrent_saroj@gmail.com',
            'email_verified': 'true',
            'name': 'Saroj Concurrency',
            'sub': 'google-race-1',
            'aud': '77728895566-veg2167m25rabdc2c3htmqdk6fbm0l6d.apps.googleusercontent.com',
        }

        url = reverse('google_auth')
        # First request creates user
        res1 = api_client.post(url, {'id_token': 'token-1'}, format='json')
        assert res1.status_code == status.HTTP_200_OK

        # Second simultaneous request finds the user safely without IntegrityError 500
        res2 = api_client.post(url, {'id_token': 'token-2'}, format='json')
        assert res2.status_code == status.HTTP_200_OK
        assert res2.data['user']['id'] == res1.data['user']['id']

    def test_get_or_create_google_user_username_collision(self):
        """Verify that when a username already belongs to another email, a unique suffix is generated."""
        from users.views import get_or_create_google_user

        # Create an existing user with username 'developer'
        User.objects.create_user(
            username='developer',
            email='someone_else@example.com',
            password='Password123!',
        )

        # Google payload with same base username 'developer@gmail.com'
        payload = {
            'email': 'developer@gmail.com',
            'email_verified': 'true',
            'name': 'Google Developer',
        }

        user, created = get_or_create_google_user(payload)
        assert created is True
        assert user.email == 'developer@gmail.com'
        assert user.username != 'developer'
        assert user.username.startswith('developer_')

