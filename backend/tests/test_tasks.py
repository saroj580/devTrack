from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from projects.models import Project, ProjectMember, Task

User = get_user_model()


class TasksAPITests(APITestCase):
    """Test suite validating Tasks API CRUD and assignment permissions."""

    def setUp(self):
        # User 1: Project Owner
        self.owner = User.objects.create_user(
            username='project_owner',
            email='owner@example.com',
            password='Password123!',
        )
        # User 2: Team Member
        self.member = User.objects.create_user(
            username='team_member',
            email='member@example.com',
            password='Password123!',
        )
        # User 3: Outsider (Not a member of the project)
        self.outsider = User.objects.create_user(
            username='outsider_user',
            email='outsider@example.com',
            password='Password123!',
        )

        # Setup Project and Member
        self.project = Project.objects.create(
            name='DevTrack Tasks API',
            owner=self.owner,
        )
        ProjectMember.objects.create(
            project=self.project,
            user=self.member,
            role=ProjectMember.ROLE_MEMBER,
        )

        # Tokens
        self.owner_token = str(RefreshToken.for_user(self.owner).access_token)
        self.member_token = str(RefreshToken.for_user(self.member).access_token)
        self.outsider_token = str(RefreshToken.for_user(self.outsider).access_token)

    def authenticate(self, token: str):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def test_unauthenticated_request_rejected(self):
        """Verify unauthenticated requests cannot access tasks API."""
        response = self.client.get('/api/tasks/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

        response = self.client.post('/api/tasks/', {'title': 'Task without token'})
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_task_by_project_member_success(self):
        """Verify project member can create a task and is set as creator."""
        self.authenticate(self.member_token)
        payload = {
            'title': 'Design Database Schema',
            'description': 'Map PostgreSQL tables',
            'project_id': self.project.id,
            'status': Task.STATUS_IN_PROGRESS,
            'priority': Task.PRIORITY_HIGH,
        }
        response = self.client.post('/api/tasks/', payload)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['title'], payload['title'])
        self.assertEqual(response.data['status'], Task.STATUS_IN_PROGRESS)
        self.assertEqual(response.data['priority'], Task.PRIORITY_HIGH)
        self.assertEqual(response.data['creator']['id'], self.member.id)
        self.assertIsNone(response.data['assignee'])

    def test_task_assignment_to_project_member_succeeds(self):
        """Verify assigning task to a valid project member succeeds."""
        self.authenticate(self.owner_token)
        payload = {
            'title': 'Implement JWT Auth',
            'project_id': self.project.id,
            'assignee_id': self.member.id,
        }
        response = self.client.post('/api/tasks/', payload)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNotNone(response.data['assignee'])
        self.assertEqual(response.data['assignee']['id'], self.member.id)
        self.assertEqual(response.data['assignee']['username'], self.member.username)

    def test_task_assignment_to_project_owner_succeeds(self):
        """Verify assigning task to the project owner succeeds."""
        self.authenticate(self.member_token)
        payload = {
            'title': 'Architecture Review',
            'project_id': self.project.id,
            'assignee_id': self.owner.id,
        }
        response = self.client.post('/api/tasks/', payload)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['assignee']['id'], self.owner.id)

    def test_task_assignment_to_non_member_rejected(self):
        """
        Verify users who are not members of the parent Project cannot
        be assigned its tasks.
        """
        self.authenticate(self.owner_token)
        payload = {
            'title': 'Attempt Illegal Assignment',
            'project_id': self.project.id,
            'assignee_id': self.outsider.id,
        }
        response = self.client.post('/api/tasks/', payload)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('assignee', response.data)
        self.assertIn(
            'Tasks can only be assigned to users who are members of the parent Project.',
            str(response.data['assignee']),
        )

    def test_non_member_cannot_create_task_in_project(self):
        """Verify users who do not belong to a project cannot create tasks in it."""
        self.authenticate(self.outsider_token)
        payload = {
            'title': 'Intruder Task',
            'project_id': self.project.id,
        }
        response = self.client.post('/api/tasks/', payload)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('project', response.data)

    def test_user_can_only_fetch_tasks_from_accessible_projects(self):
        """Verify users only fetch tasks belonging to projects they belong to."""
        # Task in Project 1 (accessible to owner & member)
        task1 = Task.objects.create(
            title='Project 1 Task',
            project=self.project,
            creator=self.owner,
        )

        # Inaccessible Project 2 owned by outsider
        outsider_project = Project.objects.create(
            name='Outsider Project',
            owner=self.outsider,
        )
        task2 = Task.objects.create(
            title='Project 2 Task',
            project=outsider_project,
            creator=self.outsider,
        )

        # Member should only see task1
        self.authenticate(self.member_token)
        response = self.client.get('/api/tasks/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        task_ids = [t['id'] for t in response.data['results']]
        self.assertIn(task1.id, task_ids)
        self.assertNotIn(task2.id, task_ids)

    def test_non_numeric_project_filter_returns_400(self):
        """Regression: a malformed ?project= filter must not raise a 500."""
        self.authenticate(self.member_token)
        response = self.client.get('/api/tasks/?project=abc')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_user_cannot_retrieve_task_in_inaccessible_project(self):
        """Verify accessing a task from an inaccessible project returns 404."""
        outsider_project = Project.objects.create(
            name='Secret Project',
            owner=self.outsider,
        )
        private_task = Task.objects.create(
            title='Secret Task',
            project=outsider_project,
            creator=self.outsider,
        )

        self.authenticate(self.member_token)
        response = self.client.get(f'/api/tasks/{private_task.id}/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_task_status_and_reassignment_validation(self):
        """Verify task status update works and reassignment to non-member is blocked."""
        task = Task.objects.create(
            title='Implement Drag Drop',
            project=self.project,
            creator=self.owner,
            status=Task.STATUS_BACKLOG,
        )

        self.authenticate(self.member_token)

        # Valid update
        update_res = self.client.patch(
            f'/api/tasks/{task.id}/',
            {'status': Task.STATUS_IN_PROGRESS, 'assignee_id': self.member.id},
        )
        self.assertEqual(update_res.status_code, status.HTTP_200_OK)
        self.assertEqual(update_res.data['status'], Task.STATUS_IN_PROGRESS)
        self.assertEqual(update_res.data['assignee']['id'], self.member.id)

        # Invalid reassignment to non-member
        invalid_res = self.client.patch(
            f'/api/tasks/{task.id}/',
            {'assignee_id': self.outsider.id},
        )
        self.assertEqual(invalid_res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('assignee', invalid_res.data)

    def test_delete_task_success(self):
        """Verify project member can delete task."""
        task = Task.objects.create(
            title='Delete Me',
            project=self.project,
            creator=self.owner,
        )

        self.authenticate(self.member_token)
        response = self.client.delete(f'/api/tasks/{task.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Task.objects.filter(id=task.id).exists())

    def test_task_key_and_branch_name_properties(self):
        """Verify task_key and branch_name properties are generated deterministically."""
        task = Task.objects.create(
            title='Setup OAuth 2.0 & Branding',
            project=self.project,
            creator=self.owner,
        )
        # self.project.name is 'DevTrack Tasks API' -> prefix 'DTA' or initials
        self.assertTrue(task.task_key.endswith(f'-{task.id}'))
        self.assertIn(task.task_key, task.branch_name)
        self.assertTrue(task.branch_name.startswith('feature/'))
        self.assertIn('setup-oauth-20-branding', task.branch_name)

    def test_task_key_serialization_in_api(self):
        """Verify task_key and branch_name are exposed in Task API responses."""
        self.authenticate(self.owner_token)
        create_res = self.client.post(
            '/api/tasks/',
            {
                'title': 'Implement Feature Twelve',
                'description': 'Task keys and branch copy',
                'project_id': self.project.id,
            },
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED)
        self.assertIn('task_key', create_res.data)
        self.assertIn('branch_name', create_res.data)
        self.assertEqual(create_res.data['task_key'], f"DTA-{create_res.data['id']}")
        self.assertEqual(
            create_res.data['branch_name'],
            f"feature/{create_res.data['task_key']}-implement-feature-twelve",
        )

        # GET detail
        detail_res = self.client.get(f"/api/tasks/{create_res.data['id']}/")
        self.assertEqual(detail_res.status_code, status.HTTP_200_OK)
        self.assertEqual(detail_res.data['task_key'], create_res.data['task_key'])
        self.assertEqual(detail_res.data['branch_name'], create_res.data['branch_name'])

    def test_task_due_date_creation_and_urgency_status(self):
        """Verify task creation with due_date and serialized urgency_status."""
        self.authenticate(self.owner_token)

        # 1. Past due date (OVERDUE)
        past_date = timezone.now() - timedelta(days=2)
        res_overdue = self.client.post(
            '/api/tasks/',
            {
                'title': 'Overdue Deployment',
                'project_id': self.project.id,
                'due_date': past_date.isoformat(),
            },
        )
        self.assertEqual(res_overdue.status_code, status.HTTP_201_CREATED)
        self.assertTrue(res_overdue.data['is_overdue'])
        self.assertEqual(res_overdue.data['urgency_status'], 'OVERDUE')

        # 2. Future due date (UPCOMING)
        future_date = timezone.now() + timedelta(days=5)
        res_future = self.client.post(
            '/api/tasks/',
            {
                'title': 'Future Sprint Item',
                'project_id': self.project.id,
                'due_date': future_date.isoformat(),
            },
        )
        self.assertEqual(res_future.status_code, status.HTTP_201_CREATED)
        self.assertFalse(res_future.data['is_overdue'])
        self.assertEqual(res_future.data['urgency_status'], 'UPCOMING')

        # 3. Done task with past date should not be marked overdue
        patch_res = self.client.patch(
            f"/api/tasks/{res_overdue.data['id']}/",
            {'status': Task.STATUS_DONE},
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertFalse(patch_res.data['is_overdue'])
        self.assertIsNone(patch_res.data['urgency_status'])

    def test_filter_tasks_by_is_overdue(self):
        """Verify filtering tasks endpoint by ?is_overdue=true."""
        self.authenticate(self.owner_token)
        past_date = timezone.now() - timedelta(days=3)
        future_date = timezone.now() + timedelta(days=3)

        overdue_task = Task.objects.create(
            title='Critical Bug',
            project=self.project,
            creator=self.owner,
            due_date=past_date,
            status=Task.STATUS_IN_PROGRESS,
        )
        future_task = Task.objects.create(
            title='Next Milestone',
            project=self.project,
            creator=self.owner,
            due_date=future_date,
            status=Task.STATUS_IN_PROGRESS,
        )

        res = self.client.get(f'/api/tasks/?project={self.project.id}&is_overdue=true')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        returned_ids = [t['id'] for t in res.data['results']]
        self.assertIn(overdue_task.id, returned_ids)
        self.assertNotIn(future_task.id, returned_ids)

    def test_task_list_is_paginated(self):
        """List responses are bounded and expose count/next for page iteration."""
        for i in range(3):
            Task.objects.create(title=f'Paged task {i}', project=self.project, creator=self.owner)

        self.authenticate(self.member_token)
        res = self.client.get(f'/api/tasks/?project={self.project.id}&page_size=2')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 3)
        self.assertEqual(len(res.data['results']), 2)
        self.assertIsNotNone(res.data['next'])

        page_two = self.client.get(f'/api/tasks/?project={self.project.id}&page_size=2&page=2')
        self.assertEqual(len(page_two.data['results']), 1)
        self.assertIsNone(page_two.data['next'])

    def test_search_matches_title_and_description_case_insensitively(self):
        login_bug = Task.objects.create(title='Fix Login redirect', project=self.project, creator=self.owner)
        oauth_task = Task.objects.create(
            title='Polish auth',
            description='Handle the OAuth LOGIN callback',
            project=self.project,
            creator=self.owner,
        )
        unrelated = Task.objects.create(title='Write docs', project=self.project, creator=self.owner)

        self.authenticate(self.member_token)
        res = self.client.get('/api/tasks/?search=login')

        self.assertEqual(res.status_code, status.HTTP_200_OK)
        returned_ids = {t['id'] for t in res.data['results']}
        self.assertEqual(returned_ids, {login_bug.id, oauth_task.id})
        self.assertNotIn(unrelated.id, returned_ids)

    def test_search_matches_task_key(self):
        target = Task.objects.create(title='Keyed task', project=self.project, creator=self.owner)
        Task.objects.create(title='Other task', project=self.project, creator=self.owner)

        self.authenticate(self.member_token)
        res = self.client.get(f'/api/tasks/?search={target.task_key}')

        returned_ids = [t['id'] for t in res.data['results']]
        self.assertEqual(returned_ids, [target.id])

    def test_search_never_leaks_tasks_from_inaccessible_projects(self):
        outsider_project = Project.objects.create(name='Secret', owner=self.outsider)
        Task.objects.create(title='Secret login work', project=outsider_project, creator=self.outsider)

        self.authenticate(self.member_token)
        res = self.client.get('/api/tasks/?search=login')

        self.assertEqual(res.data['count'], 0)

    def test_assigned_to_me_filter(self):
        mine = Task.objects.create(
            title='Mine', project=self.project, creator=self.owner, assignee=self.member,
        )
        Task.objects.create(title="Owner's", project=self.project, creator=self.owner, assignee=self.owner)
        Task.objects.create(title='Unassigned', project=self.project, creator=self.owner)

        self.authenticate(self.member_token)
        res = self.client.get('/api/tasks/?assigned_to_me=true')

        returned_ids = [t['id'] for t in res.data['results']]
        self.assertEqual(returned_ids, [mine.id])

    def test_search_and_assigned_to_me_combine(self):
        match = Task.objects.create(
            title='API pagination', project=self.project, creator=self.owner, assignee=self.member,
        )
        Task.objects.create(title='API docs', project=self.project, creator=self.owner, assignee=self.owner)

        self.authenticate(self.member_token)
        res = self.client.get('/api/tasks/?search=api&assigned_to_me=true')

        returned_ids = [t['id'] for t in res.data['results']]
        self.assertEqual(returned_ids, [match.id])
