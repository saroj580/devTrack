import pytest
from django.contrib.auth import get_user_model
from django.core import mail
from rest_framework import status
from rest_framework.test import APIClient

from projects.models import Project, ProjectInvitation, ProjectMember

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def owner_user(db):
    return User.objects.create_user(
        username='projectowner',
        email='owner@example.com',
        password='Password123!',
        is_email_verified=True,
    )


@pytest.fixture
def existing_user(db):
    return User.objects.create_user(
        username='colleague',
        email='colleague@example.com',
        password='Password123!',
        is_email_verified=True,
    )


@pytest.fixture
def test_project(db, owner_user):
    project = Project.objects.create(
        name='Alpha Project',
        description='A test project',
        owner=owner_user,
    )
    ProjectMember.objects.create(
        project=project,
        user=owner_user,
        role=ProjectMember.ROLE_ADMIN,
    )
    return project


@pytest.mark.django_db
def test_invite_existing_user(api_client, owner_user, existing_user, test_project):
    """Inviting an existing user adds them immediately and sends an email notification."""
    api_client.force_authenticate(user=owner_user)
    response = api_client.post(
        f'/api/projects/{test_project.id}/members/',
        {'username_or_email': existing_user.email, 'role': 'MEMBER'},
    )
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data['status'] == 'added'
    assert test_project.memberships.filter(user=existing_user).exists()
    assert len(mail.outbox) == 1
    assert 'You were added to Alpha Project' in mail.outbox[0].subject
    assert existing_user.email in mail.outbox[0].to


@pytest.mark.django_db
def test_invite_already_member_fails(api_client, owner_user, existing_user, test_project):
    """Attempting to invite an existing member returns a 400 error."""
    ProjectMember.objects.create(
        project=test_project,
        user=existing_user,
        role=ProjectMember.ROLE_MEMBER,
    )
    api_client.force_authenticate(user=owner_user)
    response = api_client.post(
        f'/api/projects/{test_project.id}/members/',
        {'username_or_email': existing_user.username, 'role': 'MEMBER'},
    )
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert 'already a member' in response.json()['detail']


@pytest.mark.django_db
def test_invite_unregistered_email(api_client, owner_user, test_project):
    """Inviting an unregistered email creates a ProjectInvitation and sends an email."""
    api_client.force_authenticate(user=owner_user)
    unregistered_email = 'newbie@externaldomain.com'

    response = api_client.post(
        f'/api/projects/{test_project.id}/members/',
        {'username_or_email': unregistered_email, 'role': 'MEMBER'},
    )
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data['status'] == 'invited'
    assert data['email'] == unregistered_email

    invitation = ProjectInvitation.objects.filter(email=unregistered_email).first()
    assert invitation is not None
    assert invitation.is_valid is True
    assert len(mail.outbox) == 1
    assert "You've been invited to join Alpha Project" in mail.outbox[0].subject
    assert invitation.token in mail.outbox[0].body


@pytest.mark.django_db
def test_invite_invalid_username_format(api_client, owner_user, test_project):
    """Providing a non-existent username that is not an email returns a clear 400 error."""
    api_client.force_authenticate(user=owner_user)
    response = api_client.post(
        f'/api/projects/{test_project.id}/members/',
        {'username_or_email': 'non_existent_username_without_at_symbol', 'role': 'MEMBER'},
    )
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert 'No registered user found' in response.json()['detail']


@pytest.mark.django_db
def test_validate_invitation_token(api_client, owner_user, test_project):
    """Public validate endpoint returns project details for valid tokens and fails for invalid ones."""
    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email='guest@partner.com',
        role='ADMIN',
    )

    # Valid token
    res = api_client.get(f'/api/projects/invitations/validate/?token={invite.token}')
    assert res.status_code == status.HTTP_200_OK
    assert res.json()['valid'] is True
    assert res.json()['project_name'] == 'Alpha Project'
    assert res.json()['role'] == 'ADMIN'

    # Non-existent token
    res_bad = api_client.get('/api/projects/invitations/validate/?token=fake_token_123')
    assert res_bad.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_accept_invitation_logged_in_user(api_client, owner_user, test_project):
    """An authenticated user can accept an invitation and join the project."""
    invited_user = User.objects.create_user(
        username='joiner',
        email='joiner@example.com',
        password='Password123!',
        is_email_verified=True,
    )
    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email=invited_user.email,
        role='MEMBER',
    )

    api_client.force_authenticate(user=invited_user)
    res = api_client.post('/api/projects/invitations/accept/', {'token': invite.token})
    assert res.status_code == status.HTTP_200_OK

    invite.refresh_from_db()
    assert invite.status == ProjectInvitation.STATUS_ACCEPTED
    assert test_project.memberships.filter(user=invited_user).exists()


@pytest.mark.django_db
def test_register_with_invite_token_auto_verifies_and_joins(api_client, owner_user, test_project):
    """Registering with an invite_token immediately verifies email and joins project."""
    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email='newcollaborator@team.org',
        role='ADMIN',
    )

    reg_payload = {
        'username': 'newcollaborator',
        'email': 'newcollaborator@team.org',
        'password': 'SecurePassword123!',
        'invite_token': invite.token,
    }
    response = api_client.post('/api/register/', reg_payload)
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data['needs_verification'] is False
    assert 'access' in data
    assert data['joined_project']['id'] == test_project.id

    new_user = User.objects.get(username='newcollaborator')
    assert new_user.is_email_verified is True
    membership = test_project.memberships.filter(user=new_user).first()
    assert membership is not None
    assert membership.role == 'ADMIN'


@pytest.mark.django_db
def test_list_resend_and_revoke_invitations(api_client, owner_user, test_project):
    """Project owners can list, resend, and revoke invitations."""
    api_client.force_authenticate(user=owner_user)
    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email='invitee@sample.com',
        role='MEMBER',
    )

    # 1. List
    list_res = api_client.get(f'/api/projects/{test_project.id}/invitations/')
    assert list_res.status_code == status.HTTP_200_OK
    assert len(list_res.json()) == 1

    # 2. Resend
    mail.outbox.clear()
    resend_res = api_client.post(f'/api/projects/{test_project.id}/invitations/{invite.id}/resend/')
    assert resend_res.status_code == status.HTTP_200_OK
    assert len(mail.outbox) == 1

    # 3. Revoke
    revoke_res = api_client.delete(f'/api/projects/{test_project.id}/invitations/{invite.id}/')
    assert revoke_res.status_code == status.HTTP_204_NO_CONTENT
    invite.refresh_from_db()
    assert invite.status == ProjectInvitation.STATUS_REVOKED
