from datetime import timedelta

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from projects.models import ActivityLog, Comment, Project, ProjectMember, Task

User = get_user_model()


@pytest.fixture
def owner(db):
    return User.objects.create_user(username='owner', email='owner@example.com', password='Password123!')


@pytest.fixture
def member(db):
    return User.objects.create_user(username='member', email='member@example.com', password='Password123!')


@pytest.fixture
def project(owner, member):
    project = Project.objects.create(name='Audit Project', owner=owner)
    ProjectMember.objects.create(project=project, user=owner, role=ProjectMember.ROLE_ADMIN)
    ProjectMember.objects.create(project=project, user=member)
    return project


@pytest.fixture
def task(project, owner):
    return Task.objects.create(title='Build timeline', project=project, creator=owner)


@pytest.fixture
def client_for():
    def _client(user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client
    return _client


def actions(task_obj):
    return list(task_obj.activity_logs.order_by('created_at', 'id').values_list('action', flat=True))


@pytest.mark.django_db
def test_task_creation_is_logged_with_creator(task, owner):
    log = task.activity_logs.get()
    assert log.action == ActivityLog.ACTION_CREATED
    assert log.actor == owner
    assert log.new_value == 'Build timeline'


@pytest.mark.django_db
def test_status_priority_assignee_and_due_date_changes_are_logged(client_for, member, task):
    due = timezone.now() + timedelta(days=3)
    res = client_for(member).patch(
        f'/api/tasks/{task.id}/',
        {
            'status': 'IN_PROGRESS',
            'priority': 'HIGH',
            'assignee_id': member.id,
            'due_date': due.isoformat(),
        },
        format='json',
    )
    assert res.status_code == status.HTTP_200_OK

    logs = {log.action: log for log in task.activity_logs.exclude(action=ActivityLog.ACTION_CREATED)}
    assert set(logs) == {
        ActivityLog.ACTION_STATUS_CHANGED,
        ActivityLog.ACTION_PRIORITY_CHANGED,
        ActivityLog.ACTION_ASSIGNED,
        ActivityLog.ACTION_DUE_DATE_CHANGED,
    }
    # The user who made the API request is recorded as the actor
    assert all(log.actor == member for log in logs.values())
    assert (logs['STATUS_CHANGED'].old_value, logs['STATUS_CHANGED'].new_value) == ('Backlog', 'In Progress')
    assert (logs['PRIORITY_CHANGED'].old_value, logs['PRIORITY_CHANGED'].new_value) == ('Medium', 'High')
    assert (logs['ASSIGNED'].old_value, logs['ASSIGNED'].new_value) == ('', 'member')
    assert logs['DUE_DATE_CHANGED'].old_value == ''
    assert logs['DUE_DATE_CHANGED'].new_value != ''


@pytest.mark.django_db
def test_unchanged_or_untracked_updates_are_not_logged(client_for, owner, task):
    client = client_for(owner)
    client.patch(f'/api/tasks/{task.id}/', {'status': 'BACKLOG'}, format='json')
    client.patch(f'/api/tasks/{task.id}/', {'title': 'Renamed only'}, format='json')

    assert actions(task) == [ActivityLog.ACTION_CREATED]


@pytest.mark.django_db
def test_unassigning_is_logged(owner, member, project):
    task = Task.objects.create(title='Assigned', project=project, creator=owner, assignee=member)
    task.assignee = None
    task.save()

    log = task.activity_logs.filter(action=ActivityLog.ACTION_ASSIGNED).order_by('-id').first()
    assert (log.old_value, log.new_value) == ('member', '')


@pytest.mark.django_db
def test_creating_with_assignee_logs_assignment(owner, member, project):
    task = Task.objects.create(title='Pre-assigned', project=project, creator=owner, assignee=member)
    assert actions(task) == [ActivityLog.ACTION_CREATED, ActivityLog.ACTION_ASSIGNED]


@pytest.mark.django_db
def test_comment_is_logged(client_for, member, task):
    res = client_for(member).post('/api/comments/', {'task_id': task.id, 'content': 'Looks good'}, format='json')
    assert res.status_code == status.HTTP_201_CREATED

    log = task.activity_logs.get(action=ActivityLog.ACTION_COMMENTED)
    assert log.actor == member
    assert log.new_value == 'Looks good'


@pytest.mark.django_db
def test_editing_a_comment_does_not_add_another_entry(member, task):
    comment = Comment.objects.create(task=task, author=member, content='First')
    comment.content = 'Edited'
    comment.save()

    assert task.activity_logs.filter(action=ActivityLog.ACTION_COMMENTED).count() == 1


@pytest.mark.django_db
def test_activity_endpoint_returns_newest_first(client_for, member, task):
    client = client_for(member)
    client.patch(f'/api/tasks/{task.id}/', {'status': 'REVIEW'}, format='json')

    res = client.get(f'/api/tasks/{task.id}/activity/')

    assert res.status_code == status.HTTP_200_OK
    results = res.data['results']
    assert [entry['action'] for entry in results] == ['STATUS_CHANGED', 'CREATED']
    assert results[0]['actor']['username'] == 'member'
    assert results[0]['new_value'] == 'Review'


@pytest.mark.django_db
def test_activity_endpoint_hidden_from_outsiders(client_for, task):
    outsider = User.objects.create_user(username='outsider', email='out@example.com', password='Password123!')

    res = client_for(outsider).get(f'/api/tasks/{task.id}/activity/')

    assert res.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_history_survives_actor_deletion(client_for, member, task):
    client_for(member).patch(f'/api/tasks/{task.id}/', {'status': 'DONE'}, format='json')
    member.delete()

    log = task.activity_logs.get(action=ActivityLog.ACTION_STATUS_CHANGED)
    assert log.actor is None
    assert log.new_value == 'Done'
