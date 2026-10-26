from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from projects.models import Project, ProjectMember

User = get_user_model()


class ProjectsAPITests(APITestCase):
    """Test suite covering Projects CRUD API and access control."""

    def setUp(self):
        self.user1 = User.objects.create_user(
            username='developer1',
            email='dev1@example.com',
            password='Password123!',
        )
        self.user2 = User.objects.create_user(
            username='developer2',
            email='dev2@example.com',
            password='Password123!',
        )

        self.user1_token = str(RefreshToken.for_user(self.user1).access_token)
        self.user2_token = str(RefreshToken.for_user(self.user2).access_token)

    def authenticate(self, token: str):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_unauthenticated_request_rejected(self):
        """Verify unauthenticated requests cannot access projects API."""
        response = self.client.get('/api/projects/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

        response = self.client.post('/api/projects/', {'name': 'Unauthorized Project'})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_project_success(self):
        """Verify user can create a project and is set as owner & admin."""
        self.authenticate(self.user1_token)
        payload = {
            'name': 'DevTrack Platform',
            'description': 'Developer tracking system',
        }
        response = self.client.post('/api/projects/', payload)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], payload['name'])
        self.assertEqual(response.data['description'], payload['description'])
        self.assertEqual(response.data['owner']['id'], self.user1.id)
        self.assertTrue(response.data['is_owner'])

        # Verify database state
        project = Project.objects.get(id=response.data['id'])
        self.assertEqual(project.owner, self.user1)
        self.assertTrue(
            ProjectMember.objects.filter(
                project=project,
                user=self.user1,
                role=ProjectMember.ROLE_ADMIN,
            ).exists()
        )

    def test_create_project_empty_name_fails(self):
        """Verify project creation requires a non-empty name."""
        self.authenticate(self.user1_token)
        response = self.client.post('/api/projects/', {'name': '   '})

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('name', response.data)

    def test_user_can_only_fetch_own_or_belonging_projects(self):
        """Verify users only see projects they own or belong to."""
        proj1 = Project.objects.create(name="Dev 1 Project", owner=self.user1)
        Project.objects.create(name="Dev 2 Project", owner=self.user2)

        # User 1 list
        self.authenticate(self.user1_token)
        res1 = self.client.get('/api/projects/')
        self.assertEqual(res1.status_code, status.HTTP_200_OK)
        project_ids_1 = [p['id'] for p in res1.data['results']]
        self.assertIn(proj1.id, project_ids_1)
        self.assertEqual(len(project_ids_1), 1)

        # User 2 list
        self.authenticate(self.user2_token)
        res2 = self.client.get('/api/projects/')
        self.assertEqual(res2.status_code, status.HTTP_200_OK)
        project_ids_2 = [p['id'] for p in res2.data['results']]
        self.assertNotIn(proj1.id, project_ids_2)
        self.assertEqual(len(project_ids_2), 1)

    def test_user_cannot_access_other_users_private_project(self):
        """Verify user receives 404 when querying an inaccessible project."""
        proj1 = Project.objects.create(name="Private Project", owner=self.user1)

        self.authenticate(self.user2_token)
        response = self.client.get(f'/api/projects/{proj1.id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_member_can_retrieve_shared_project(self):
        """Verify project members can access project they belong to."""
        proj1 = Project.objects.create(name="Shared Project", owner=self.user1)
        ProjectMember.objects.create(
            project=proj1,
            user=self.user2,
            role=ProjectMember.ROLE_MEMBER,
        )

        self.authenticate(self.user2_token)
        response = self.client.get(f'/api/projects/{proj1.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], proj1.id)
        self.assertFalse(response.data['is_owner'])

    def test_update_project_success(self):
        """Verify owner can update their project."""
        proj = Project.objects.create(name="Original Title", owner=self.user1)

        self.authenticate(self.user1_token)
        response = self.client.patch(
            f'/api/projects/{proj.id}/',
            {'name': 'Updated Title', 'description': 'Updated Desc'},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Updated Title')
        self.assertEqual(response.data['description'], 'Updated Desc')

    def test_non_owner_cannot_update_or_delete_project(self):
        """Verify non-owner member cannot update or delete project."""
        proj = Project.objects.create(name="Protected Project", owner=self.user1)
        ProjectMember.objects.create(
            project=proj,
            user=self.user2,
            role=ProjectMember.ROLE_MEMBER,
        )

        self.authenticate(self.user2_token)

        # Attempt update
        update_res = self.client.patch(
            f'/api/projects/{proj.id}/',
            {'name': 'Hacked Title'},
        )
        self.assertEqual(update_res.status_code, status.HTTP_403_FORBIDDEN)

        # Attempt delete
        delete_res = self.client.delete(f'/api/projects/{proj.id}/')
        self.assertEqual(delete_res.status_code, status.HTTP_403_FORBIDDEN)

    def test_delete_project_success(self):
        """Verify owner can delete their project."""
        proj = Project.objects.create(name="To Be Deleted", owner=self.user1)

        self.authenticate(self.user1_token)
        response = self.client.delete(f'/api/projects/{proj.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Project.objects.filter(id=proj.id).exists())
