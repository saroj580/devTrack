from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from projects.models import Comment, Project, ProjectMember, Task

User = get_user_model()


class CommentsAndMembersAPITests(APITestCase):
    """Test suite validating Comments API and Project Member Invitation."""

    def setUp(self):
        self.owner = User.objects.create_user(
            username='project_owner',
            email='owner@example.com',
            password='Password123!',
        )
        self.member = User.objects.create_user(
            username='team_coder',
            email='coder@example.com',
            password='Password123!',
        )
        self.outsider = User.objects.create_user(
            username='random_person',
            email='random@example.com',
            password='Password123!',
        )

        self.project = Project.objects.create(
            name='DevTrack Collab',
            owner=self.owner,
        )
        ProjectMember.objects.create(
            project=self.project,
            user=self.member,
            role=ProjectMember.ROLE_MEMBER,
        )

        self.task = Task.objects.create(
            title='Setup React Router',
            project=self.project,
            creator=self.owner,
        )

        self.owner_token = str(RefreshToken.for_user(self.owner).access_token)
        self.member_token = str(RefreshToken.for_user(self.member).access_token)
        self.outsider_token = str(RefreshToken.for_user(self.outsider).access_token)

    def authenticate(self, token: str):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    # --- MEMBER INVITATION TESTS ---

    def test_owner_can_invite_member_by_username(self):
        """Verify inviting an existing user by username sends an invitation to their email."""
        self.authenticate(self.owner_token)
        response = self.client.post(
            f'/api/projects/{self.project.id}/members/',
            {'username_or_email': self.outsider.username, 'role': 'MEMBER'},
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['status'], 'invited')
        self.assertEqual(response.data['email'], self.outsider.email)
        # Membership is only created once the invitee accepts
        self.assertFalse(
            self.project.memberships.filter(user=self.outsider).exists()
        )

    def test_owner_can_invite_member_by_email(self):
        """Verify inviting an existing user by email records the requested role on the invitation."""
        self.authenticate(self.owner_token)
        response = self.client.post(
            f'/api/projects/{self.project.id}/members/',
            {'username_or_email': self.outsider.email, 'role': 'ADMIN'},
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        invitation = self.project.invitations.get(email=self.outsider.email)
        self.assertEqual(invitation.role, 'ADMIN')
        self.assertEqual(invitation.status, 'PENDING')

    def test_non_owner_cannot_invite_members(self):
        """Verify regular members or outsiders cannot invite members."""
        self.authenticate(self.member_token)
        response = self.client.post(
            f'/api/projects/{self.project.id}/members/',
            {'username_or_email': self.outsider.username},
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_invite_already_existing_member_fails(self):
        """Verify adding a user who is already a member returns 400."""
        self.authenticate(self.owner_token)
        response = self.client.post(
            f'/api/projects/{self.project.id}/members/',
            {'username_or_email': self.member.username},
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_get_project_members_list(self):
        """Verify retrieving the list of project members."""
        self.authenticate(self.member_token)
        response = self.client.get(f'/api/projects/{self.project.id}/members/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(response.data), 1)

    # --- COMMENTS API TESTS ---

    def test_create_comment_by_member_success(self):
        """Verify project member can post a comment to a task."""
        self.authenticate(self.member_token)
        response = self.client.post(
            '/api/comments/',
            {'task_id': self.task.id, 'content': 'Looks great, working on it.'},
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['author']['id'], self.member.id)
        self.assertEqual(response.data['content'], 'Looks great, working on it.')

    def test_non_member_cannot_comment_on_task(self):
        """Verify outsider cannot post a comment to task in private project."""
        self.authenticate(self.outsider_token)
        response = self.client.post(
            '/api/comments/',
            {'task_id': self.task.id, 'content': 'Spam comment.'},
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_filter_comments_by_task(self):
        """Verify querying comments by task id."""
        comment = Comment.objects.create(
            task=self.task,
            author=self.owner,
            content='Initial spec review.',
        )

        self.authenticate(self.member_token)
        response = self.client.get(f'/api/comments/?task={self.task.id}')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        comment_ids = [c['id'] for c in response.data['results']]
        self.assertIn(comment.id, comment_ids)

    def test_author_can_delete_comment(self):
        """Verify comment author can delete their comment."""
        comment = Comment.objects.create(
            task=self.task,
            author=self.member,
            content='To be removed',
        )

        self.authenticate(self.member_token)
        response = self.client.delete(f'/api/comments/{comment.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Comment.objects.filter(id=comment.id).exists())

    def test_project_owner_cannot_edit_others_comment(self):
        """Regression: owners may moderate (delete) comments but never rewrite someone else's words."""
        comment = Comment.objects.create(
            task=self.task,
            author=self.member,
            content='Original wording',
        )

        self.authenticate(self.owner_token)
        response = self.client.patch(
            f'/api/comments/{comment.id}/',
            {'content': 'Rewritten by owner'},
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        comment.refresh_from_db()
        self.assertEqual(comment.content, 'Original wording')

    def test_author_can_edit_own_comment(self):
        comment = Comment.objects.create(
            task=self.task,
            author=self.member,
            content='Typo hre',
        )

        self.authenticate(self.member_token)
        response = self.client.patch(
            f'/api/comments/{comment.id}/',
            {'content': 'Typo here'},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        comment.refresh_from_db()
        self.assertEqual(comment.content, 'Typo here')

    def test_project_admin_can_delete_others_comment(self):
        admin = User.objects.create_user(
            username='project_admin',
            email='padmin@example.com',
            password='Password123!',
        )
        ProjectMember.objects.create(project=self.project, user=admin, role=ProjectMember.ROLE_ADMIN)
        comment = Comment.objects.create(
            task=self.task,
            author=self.member,
            content='Spam',
        )

        self.authenticate(str(RefreshToken.for_user(admin).access_token))
        response = self.client.delete(f'/api/comments/{comment.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
