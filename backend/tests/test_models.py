from django.contrib.auth import get_user_model
from django.test import TestCase

from projects.models import Comment, Project, Task, generate_project_prefix

User = get_user_model()


class CoreModelsTests(TestCase):
    """Test suite validating Project, Task, and Comment database models."""

    def setUp(self):
        self.owner = User.objects.create_user(
            username='project_owner',
            email='owner@example.com',
            password='Password123!',
        )
        self.developer = User.objects.create_user(
            username='dev_coder',
            email='dev@example.com',
            password='Password123!',
        )

    def test_project_creation_and_title_sync(self):
        """Verify project creation, title/name synchronization, and str method."""
        project = Project.objects.create(
            name='DevTrack Core',
            description='Core tracking system',
            owner=self.owner,
        )
        self.assertEqual(project.title, 'DevTrack Core')
        self.assertEqual(str(project), 'DevTrack Core')
        self.assertIsNotNone(project.created_at)
        self.assertIsNotNone(project.updated_at)

        # Test setting title syncs to name
        project2 = Project.objects.create(
            title='Kanban Board',
            owner=self.owner,
        )
        self.assertEqual(project2.name, 'Kanban Board')

    def test_task_creation_and_defaults(self):
        """Verify task model creation, default values, and foreign keys."""
        project = Project.objects.create(name='DevTrack Tasks', owner=self.owner)
        task = Task.objects.create(
            title='Implement Drag and Drop',
            description='Use dnd-kit for cards',
            project=project,
            creator=self.owner,
        )

        # Verify defaults
        self.assertEqual(task.status, Task.STATUS_BACKLOG)
        self.assertEqual(task.priority, Task.PRIORITY_MEDIUM)
        self.assertIsNone(task.assignee)
        self.assertEqual(task.project, project)
        self.assertEqual(task.creator, self.owner)
        self.assertIn('Implement Drag and Drop', str(task))

    def test_task_status_and_priority_options(self):
        """Verify task status and priority choices can be set and updated."""
        project = Project.objects.create(name='DevTrack Sprint', owner=self.owner)
        task = Task.objects.create(
            title='Fix Auth Interceptor',
            status=Task.STATUS_IN_PROGRESS,
            priority=Task.PRIORITY_HIGH,
            project=project,
            creator=self.owner,
            assignee=self.developer,
        )

        self.assertEqual(task.status, 'IN_PROGRESS')
        self.assertEqual(task.priority, 'HIGH')
        self.assertEqual(task.assignee, self.developer)

        # Update lifecycle
        task.status = Task.STATUS_REVIEW
        task.save()
        self.assertEqual(task.status, 'REVIEW')

        task.status = Task.STATUS_DONE
        task.save()
        self.assertEqual(task.status, 'DONE')

    def test_task_assignee_set_null_on_user_delete(self):
        """Verify deleting an assignee nullifies task.assignee without deleting task."""
        project = Project.objects.create(name='DevTrack Safety', owner=self.owner)
        task = Task.objects.create(
            title='Code Review',
            project=project,
            creator=self.owner,
            assignee=self.developer,
        )

        self.developer.delete()
        task.refresh_from_db()
        self.assertIsNone(task.assignee)
        self.assertTrue(Task.objects.filter(id=task.id).exists())

    def test_task_cascade_delete_on_project_delete(self):
        """Verify deleting a project cascades and deletes all child tasks."""
        project = Project.objects.create(name='Doomed Project', owner=self.owner)
        task = Task.objects.create(
            title='Doomed Task',
            project=project,
            creator=self.owner,
        )

        project.delete()
        self.assertFalse(Task.objects.filter(id=task.id).exists())

    def test_comment_creation_and_task_relationship(self):
        """Verify comment model creation, author link, and task reverse relation."""
        project = Project.objects.create(name='DevTrack Discussion', owner=self.owner)
        task = Task.objects.create(
            title='Implement API ViewSet',
            project=project,
            creator=self.owner,
        )

        comment = Comment.objects.create(
            task=task,
            author=self.developer,
            content='I have added the permissions check on the queryset.',
        )

        self.assertEqual(comment.task, task)
        self.assertEqual(comment.author, self.developer)
        self.assertEqual(task.comments.count(), 1)
        self.assertEqual(task.comments.first(), comment)
        self.assertEqual(self.developer.task_comments.first(), comment)
        self.assertIn('Comment by dev_coder on Implement API ViewSet', str(comment))

    def test_comment_cascade_delete_on_task_delete(self):
        """Verify deleting a task deletes all associated comments."""
        project = Project.objects.create(name='DevTrack Clean', owner=self.owner)
        task = Task.objects.create(
            title='Task With Comments',
            project=project,
            creator=self.owner,
        )
        comment = Comment.objects.create(
            task=task,
            author=self.owner,
            content='First comment',
        )

        task.delete()
        self.assertFalse(Comment.objects.filter(id=comment.id).exists())

    def test_project_prefix_and_task_key_branch_generation(self):
        """Verify project prefix deduction, task_key, and branch_name calculations."""
        # Test helper directly
        self.assertEqual(generate_project_prefix('DevTrack'), 'DT')
        self.assertEqual(generate_project_prefix('Mobile Application Suite'), 'MAS')
        self.assertEqual(generate_project_prefix('backend'), 'BAC')
        self.assertEqual(generate_project_prefix(''), 'DT')

        # Test model properties
        project = Project.objects.create(name='DevTrack Core', owner=self.owner)
        task = Task.objects.create(
            title='Implement Google & GitHub OAuth 2.0 Auth',
            project=project,
            creator=self.owner,
        )
        self.assertEqual(task.task_key, f'DTC-{task.id}')
        self.assertTrue(task.branch_name.startswith(f'feature/{task.task_key}-'))
        self.assertIn('implement-google-github-oauth', task.branch_name)

        # Unsaved task without ID
        unsaved = Task(title='New Task')
        self.assertEqual(unsaved.task_key, '')
        self.assertEqual(unsaved.branch_name, '')
