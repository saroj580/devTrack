import pytest
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APIClient

from projects.models import Project, ProjectMember, Subtask, Task

User = get_user_model()


@pytest.fixture
def owner(db):
    return User.objects.create_user(username='owner', email='owner@example.com', password='Password123!')


@pytest.fixture
def member(db):
    return User.objects.create_user(username='member', email='member@example.com', password='Password123!')


@pytest.fixture
def outsider(db):
    return User.objects.create_user(username='outsider', email='out@example.com', password='Password123!')


@pytest.fixture
def project(owner, member):
    project = Project.objects.create(name='Checklist Project', owner=owner)
    ProjectMember.objects.create(project=project, user=owner, role=ProjectMember.ROLE_ADMIN)
    ProjectMember.objects.create(project=project, user=member)
    return project


@pytest.fixture
def task(project, owner):
    return Task.objects.create(title='Ship checklist', project=project, creator=owner)


@pytest.fixture
def client_for():
    def _client(user):
        client = APIClient()
        client.force_authenticate(user=user)
        return client
    return _client


@pytest.mark.django_db
def test_member_can_create_subtasks_in_order(client_for, member, task):
    client = client_for(member)
    first = client.post('/api/subtasks/', {'task_id': task.id, 'title': '  Write tests  '}, format='json')
    second = client.post('/api/subtasks/', {'task_id': task.id, 'title': 'Update docs'}, format='json')

    assert first.status_code == status.HTTP_201_CREATED
    assert first.data['title'] == 'Write tests'
    assert first.data['is_completed'] is False
    assert (first.data['position'], second.data['position']) == (0, 1)


@pytest.mark.django_db
def test_list_subtasks_for_task_in_position_order(client_for, member, task, project, owner):
    other_task = Task.objects.create(title='Other', project=project, creator=owner)
    b = Subtask.objects.create(task=task, title='B', position=1)
    a = Subtask.objects.create(task=task, title='A', position=0)
    Subtask.objects.create(task=other_task, title='Not mine', position=0)

    res = client_for(member).get(f'/api/subtasks/?task={task.id}')

    assert res.status_code == status.HTTP_200_OK
    assert [s['id'] for s in res.data['results']] == [a.id, b.id]


@pytest.mark.django_db
def test_toggle_and_rename_subtask(client_for, member, task):
    subtask = Subtask.objects.create(task=task, title='Draft')
    client = client_for(member)

    toggled = client.patch(f'/api/subtasks/{subtask.id}/', {'is_completed': True}, format='json')
    renamed = client.patch(f'/api/subtasks/{subtask.id}/', {'title': 'Final'}, format='json')

    assert toggled.status_code == status.HTTP_200_OK
    assert renamed.status_code == status.HTTP_200_OK
    subtask.refresh_from_db()
    assert subtask.is_completed is True
    assert subtask.title == 'Final'


@pytest.mark.django_db
def test_delete_subtask(client_for, member, task):
    subtask = Subtask.objects.create(task=task, title='Remove me')

    res = client_for(member).delete(f'/api/subtasks/{subtask.id}/')

    assert res.status_code == status.HTTP_204_NO_CONTENT
    assert not Subtask.objects.filter(id=subtask.id).exists()


@pytest.mark.django_db
def test_blank_title_rejected(client_for, member, task):
    res = client_for(member).post('/api/subtasks/', {'task_id': task.id, 'title': '   '}, format='json')
    assert res.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_outsider_cannot_create_view_or_modify_subtasks(client_for, outsider, task):
    subtask = Subtask.objects.create(task=task, title='Private')
    client = client_for(outsider)

    create = client.post('/api/subtasks/', {'task_id': task.id, 'title': 'Sneaky'}, format='json')
    listing = client.get(f'/api/subtasks/?task={task.id}')
    patch = client.patch(f'/api/subtasks/{subtask.id}/', {'is_completed': True}, format='json')
    delete = client.delete(f'/api/subtasks/{subtask.id}/')

    assert create.status_code == status.HTTP_400_BAD_REQUEST
    assert listing.data['count'] == 0
    assert patch.status_code == status.HTTP_404_NOT_FOUND
    assert delete.status_code == status.HTTP_404_NOT_FOUND
    subtask.refresh_from_db()
    assert subtask.is_completed is False


@pytest.mark.django_db
def test_subtask_cannot_be_moved_to_another_task(client_for, member, task, project, owner):
    other_task = Task.objects.create(title='Other', project=project, creator=owner)
    subtask = Subtask.objects.create(task=task, title='Stay here')

    res = client_for(member).patch(f'/api/subtasks/{subtask.id}/', {'task_id': other_task.id}, format='json')

    assert res.status_code == status.HTTP_400_BAD_REQUEST
    subtask.refresh_from_db()
    assert subtask.task_id == task.id


@pytest.mark.django_db
def test_non_numeric_task_filter_returns_400(client_for, member):
    res = client_for(member).get('/api/subtasks/?task=abc')
    assert res.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_task_payload_includes_checklist_progress(client_for, member, task):
    Subtask.objects.create(task=task, title='Done 1', is_completed=True)
    Subtask.objects.create(task=task, title='Done 2', is_completed=True)
    Subtask.objects.create(task=task, title='Open', is_completed=False)
    client = client_for(member)

    listed = next(t for t in client.get('/api/tasks/').data['results'] if t['id'] == task.id)
    detail = client.get(f'/api/tasks/{task.id}/').data

    for payload in (listed, detail):
        assert payload['subtasks_total'] == 3
        assert payload['subtasks_completed'] == 2


@pytest.mark.django_db
def test_checklist_counts_unaffected_by_multiple_project_members(client_for, owner, member, task):
    """The membership join must not inflate annotated subtask counts."""
    Subtask.objects.create(task=task, title='Only one')

    for user in (owner, member):
        payload = client_for(user).get(f'/api/tasks/{task.id}/').data
        assert payload['subtasks_total'] == 1


@pytest.mark.django_db
def test_subtasks_deleted_with_task(task):
    Subtask.objects.create(task=task, title='Cascade')
    task.delete()
    assert Subtask.objects.count() == 0
