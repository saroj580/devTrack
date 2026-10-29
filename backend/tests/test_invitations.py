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
    """Inviting an existing user sends an invitation they must accept before joining."""
    api_client.force_authenticate(user=owner_user)
    response = api_client.post(
        f'/api/projects/{test_project.id}/members/',
        {'username_or_email': existing_user.username, 'role': 'MEMBER'},
    )
    assert response.status_code == status.HTTP_201_CREATED
    data = response.json()
    assert data['status'] == 'invited'
    assert data['email'] == existing_user.email
    assert not test_project.memberships.filter(user=existing_user).exists()
    assert len(mail.outbox) == 1
    assert "You've been invited to join Alpha Project" in mail.outbox[0].subject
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


@pytest.fixture
def admin_user(db, test_project):
    admin = User.objects.create_user(
        username='projectadmin',
        email='admin@example.com',
        password='Password123!',
        is_email_verified=True,
    )
    ProjectMember.objects.create(project=test_project, user=admin, role=ProjectMember.ROLE_ADMIN)
    return admin


@pytest.mark.django_db
def test_admin_can_invite_resend_and_revoke(api_client, admin_user, test_project):
    """Admins have the same invitation rights as the owner."""
    api_client.force_authenticate(user=admin_user)
    res = api_client.post(
        f'/api/projects/{test_project.id}/members/',
        {'username_or_email': 'teammate@example.com'},
    )
    assert res.status_code == status.HTTP_201_CREATED
    invite_id = res.json()['id']

    resend = api_client.post(f'/api/projects/{test_project.id}/invitations/{invite_id}/resend/')
    assert resend.status_code == status.HTTP_200_OK

    revoke = api_client.delete(f'/api/projects/{test_project.id}/invitations/{invite_id}/')
    assert revoke.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.django_db
def test_admin_can_update_project_and_remove_members(api_client, admin_user, existing_user, test_project):
    ProjectMember.objects.create(project=test_project, user=existing_user)
    api_client.force_authenticate(user=admin_user)

    update = api_client.patch(f'/api/projects/{test_project.id}/', {'name': 'Renamed'}, format='json')
    assert update.status_code == status.HTTP_200_OK
    assert update.json()['can_manage'] is True

    remove = api_client.delete(f'/api/projects/{test_project.id}/members/{existing_user.id}/')
    assert remove.status_code == status.HTTP_204_NO_CONTENT


@pytest.mark.django_db
def test_admin_cannot_delete_project_or_remove_owner(api_client, admin_user, owner_user, test_project):
    api_client.force_authenticate(user=admin_user)

    delete = api_client.delete(f'/api/projects/{test_project.id}/')
    assert delete.status_code == status.HTTP_403_FORBIDDEN

    remove_owner = api_client.delete(f'/api/projects/{test_project.id}/members/{owner_user.id}/')
    assert remove_owner.status_code == status.HTTP_400_BAD_REQUEST
    assert Project.objects.filter(id=test_project.id).exists()


@pytest.mark.django_db
def test_regular_member_cannot_manage_project(api_client, existing_user, test_project):
    ProjectMember.objects.create(project=test_project, user=existing_user)
    api_client.force_authenticate(user=existing_user)

    update = api_client.patch(f'/api/projects/{test_project.id}/', {'name': 'Hijacked'}, format='json')
    assert update.status_code == status.HTTP_403_FORBIDDEN
    detail = api_client.get(f'/api/projects/{test_project.id}/')
    assert detail.json()['can_manage'] is False


@pytest.mark.django_db
def test_accept_invitation_rejects_different_account(api_client, owner_user, existing_user, test_project):
    """Regression: an invite token cannot be redeemed by an account with a different email."""
    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email='someone-else@example.com',
        role='ADMIN',
    )
    api_client.force_authenticate(user=existing_user)

    res = api_client.post('/api/projects/invitations/accept/', {'token': invite.token})

    assert res.status_code == status.HTTP_403_FORBIDDEN
    assert not test_project.memberships.filter(user=existing_user).exists()
    invite.refresh_from_db()
    assert invite.status == ProjectInvitation.STATUS_PENDING


@pytest.mark.django_db
def test_accept_member_invitation_does_not_demote_admin(api_client, owner_user, admin_user, test_project):
    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email=admin_user.email,
        role='MEMBER',
    )
    api_client.force_authenticate(user=admin_user)

    res = api_client.post('/api/projects/invitations/accept/', {'token': invite.token})

    assert res.status_code == status.HTTP_200_OK
    assert test_project.memberships.get(user=admin_user).role == ProjectMember.ROLE_ADMIN


@pytest.mark.django_db
def test_resend_does_not_revive_accepted_invitation(api_client, owner_user, test_project):
    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email='done@example.com',
        role='MEMBER',
    )
    invite.status = ProjectInvitation.STATUS_ACCEPTED
    invite.save()
    api_client.force_authenticate(user=owner_user)

    res = api_client.post(f'/api/projects/{test_project.id}/invitations/{invite.id}/resend/')

    assert res.status_code == status.HTTP_400_BAD_REQUEST
    invite.refresh_from_db()
    assert invite.status == ProjectInvitation.STATUS_ACCEPTED


@pytest.mark.django_db
def test_removing_member_unassigns_their_tasks(api_client, owner_user, existing_user, test_project):
    from projects.models import Task

    ProjectMember.objects.create(project=test_project, user=existing_user)
    task = Task.objects.create(
        title='Assigned work',
        project=test_project,
        creator=owner_user,
        assignee=existing_user,
    )
    api_client.force_authenticate(user=owner_user)

    res = api_client.delete(f'/api/projects/{test_project.id}/members/{existing_user.id}/')

    assert res.status_code == status.HTTP_204_NO_CONTENT
    task.refresh_from_db()
    assert task.assignee is None


@pytest.mark.django_db
def test_invite_reports_email_sent_when_delivery_succeeds(api_client, owner_user, test_project):
    api_client.force_authenticate(user=owner_user)
    res = api_client.post(
        f'/api/projects/{test_project.id}/members/',
        {'username_or_email': 'delivered@example.com'},
    )
    data = res.json()
    assert res.status_code == status.HTTP_201_CREATED
    assert data['email_sent'] is True
    assert 'invite_link' not in data
    assert len(mail.outbox) == 1


@pytest.mark.django_db
def test_invite_reports_failed_email_with_share_link(api_client, owner_user, test_project):
    """Regression: SMTP failures used to be swallowed while the API claimed the email was sent."""
    import smtplib
    from unittest.mock import patch

    api_client.force_authenticate(user=owner_user)
    rejection = smtplib.SMTPAuthenticationError(535, b'5.7.8 Username and Password not accepted')
    with patch('projects.views.send_mail', side_effect=rejection):
        res = api_client.post(
            f'/api/projects/{test_project.id}/members/',
            {'username_or_email': 'undelivered@example.com'},
        )

    data = res.json()
    assert res.status_code == status.HTTP_201_CREATED
    assert data['email_sent'] is False
    assert 'could not be sent' in data['message']
    invite = ProjectInvitation.objects.get(email='undelivered@example.com')
    assert data['invite_link'].endswith(f'/accept-invite?token={invite.token}')


@pytest.mark.django_db
def test_resend_reports_failed_email_with_new_link(api_client, owner_user, test_project):
    import smtplib
    from unittest.mock import patch

    invite = ProjectInvitation.create_or_refresh(
        project=test_project,
        inviter=owner_user,
        email='retry@example.com',
        role='MEMBER',
    )
    api_client.force_authenticate(user=owner_user)
    with patch('projects.views.send_mail', side_effect=smtplib.SMTPServerDisconnected('closed')):
        res = api_client.post(f'/api/projects/{test_project.id}/invitations/{invite.id}/resend/')

    data = res.json()
    invite.refresh_from_db()
    assert res.status_code == status.HTTP_200_OK
    assert data['email_sent'] is False
    assert data['invite_link'].endswith(f'token={invite.token}')
