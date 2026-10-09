from django.db.models import Q
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import Project, ProjectMember, Task
from .permissions import IsProjectMemberForTask, IsProjectOwnerOrMember
from .serializers import ProjectSerializer, TaskSerializer


class ProjectViewSet(viewsets.ModelViewSet):
    """
    ModelViewSet providing full CRUD operations for Projects.
    Ensures users can only access projects they own or belong to.
    """

    serializer_class = ProjectSerializer
    permission_classes = (IsAuthenticated, IsProjectOwnerOrMember)

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Project.objects.none()

        return (
            Project.objects.filter(Q(owner=user) | Q(members=user))
            .select_related('owner')
            .prefetch_related('members')
            .distinct()
        )

    def perform_create(self, serializer):
        project = serializer.save(owner=self.request.user)
        # Automatically register the creator as an ADMIN member
        ProjectMember.objects.get_or_create(
            project=project,
            user=self.request.user,
            defaults={'role': ProjectMember.ROLE_ADMIN},
        )


class TaskViewSet(viewsets.ModelViewSet):
    """
    ModelViewSet providing full CRUD operations for Tasks.
    Ensures users can only access and manipulate tasks belonging to projects
    they own or belong to.
    """

    serializer_class = TaskSerializer
    permission_classes = (IsAuthenticated, IsProjectMemberForTask)

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Task.objects.none()

        qs = (
            Task.objects.filter(Q(project__owner=user) | Q(project__members=user))
            .select_related('project', 'assignee', 'creator')
            .distinct()
        )

        project_id = self.request.query_params.get('project')
        if project_id:
            qs = qs.filter(project_id=project_id)

        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)

        priority_param = self.request.query_params.get('priority')
        if priority_param:
            qs = qs.filter(priority=priority_param)

        return qs

    def perform_create(self, serializer):
        serializer.save(creator=self.request.user)
