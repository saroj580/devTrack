from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.urls import reverse
import pytest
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
            'name': 'Code Flow User',
            'sub': 'google-99999',
            'aud': '77728895566-veg2167m25rabdc2c3htmqdk6fbm0l6d.apps.googleusercontent.com',
        }

        url = reverse('google_auth')
        response = api_client.post(
            url,
            {
                'code': 'mock-auth-code',
                'redirect_uri': 'http://localhost:5000/api/auth/google/callback',
            },
            format='json',
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data['user']['email'] == 'codeuser@example.com'
        assert 'access' in response.data
