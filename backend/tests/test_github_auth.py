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
class TestGitHubOAuth:
    """Test suite for GitHub OAuth endpoints and authentication flow."""

    def test_github_auth_url_endpoint(self, api_client):
        url = reverse('github_auth_url')
        response = api_client.get(url)
        assert response.status_code == status.HTTP_200_OK
        assert 'url' in response.data
        assert 'https://github.com/login/oauth/authorize' in response.data['url']
        assert 'client_id' in response.data
        assert 'redirect_uri' in response.data

    def test_github_auth_missing_code_fails(self, api_client):
        url = reverse('github_auth')
        response = api_client.post(url, {}, format='json')
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert 'code' in response.data

    @patch('users.views.exchange_github_code')
    def test_github_auth_new_user_creation_success(self, mock_exchange, api_client):
        mock_exchange.return_value = {
            'email': 'octocat@github.dev',
            'username': 'octocat',
            'name': 'The Octocat',
            'github_id': 583231,
        }

        url = reverse('github_auth')
        response = api_client.post(
            url,
            {'code': 'valid-mock-github-code'},
            format='json',
        )

        assert response.status_code == status.HTTP_200_OK
        assert 'access' in response.data
        assert 'refresh' in response.data
        assert response.data['user']['email'] == 'octocat@github.dev'
        assert response.data['user']['username'] == 'octocat'
        assert response.data['is_new_user'] is True

        user = User.objects.get(email='octocat@github.dev')
        assert user.has_usable_password() is False

    @patch('users.views.exchange_github_code')
    def test_github_auth_existing_user_links_success(self, mock_exchange, api_client):
        existing_user = User.objects.create_user(
            username='existingdev',
            email='existingdev@github.dev',
            password='ExistingPassword123!',
        )

        mock_exchange.return_value = {
            'email': 'existingdev@github.dev',
            'username': 'existingdev',
            'name': 'Existing Developer',
            'github_id': 991122,
        }

        url = reverse('github_auth')
        response = api_client.post(
            url,
            {'code': 'mock-code-for-existing'},
            format='json',
        )

        assert response.status_code == status.HTTP_200_OK
        assert response.data['user']['id'] == existing_user.id
        assert response.data['is_new_user'] is False

    @patch('users.views.exchange_github_code')
    def test_github_auth_invalid_code_rejected(self, mock_exchange, api_client):
        mock_exchange.side_effect = ValueError('Failed to exchange GitHub authorization code: Bad verification code.')

        url = reverse('github_auth')
        response = api_client.post(
            url,
            {'code': 'expired-or-bad-code'},
            format='json',
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert 'Failed to exchange GitHub authorization code' in response.data['detail']

    @patch('users.views.exchange_github_code')
    def test_jwt_protected_endpoint_accessible_with_github_token(self, mock_exchange, api_client):
        mock_exchange.return_value = {
            'email': 'apiuser@github.dev',
            'username': 'apiuser',
            'name': 'API Dev',
            'github_id': 123456,
        }

        url = reverse('github_auth')
        login_res = api_client.post(url, {'code': 'auth-code'}, format='json')
        assert login_res.status_code == status.HTTP_200_OK
        access_token = login_res.data['access']

        # Use token to access protected projects list endpoint
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f'Bearer {access_token}')
        protected_res = client.get('/api/projects/')
        assert protected_res.status_code == status.HTTP_200_OK
