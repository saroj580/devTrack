from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Comment, Project, ProjectMember, Task
from .permissions import (
    IsCommentAuthorOrProjectOwner,
    IsProjectMemberForTask,
    IsProjectOwnerOrMember,
)
from .serializers import (
    CommentSerializer,
    InviteMemberSerializer,
    ProjectMemberSerializer,
    ProjectSerializer,
    TaskSerializer,
)

User = get_user_model()


class ProjectViewSet(viewsets.ModelViewSet):
    """
    ModelViewSet providing full CRUD operations for Projects,
    plus member management actions.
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

    @action(detail=True, methods=['get', 'post'], url_path='members')
    def members(self, request, pk=None):
        """List or add members to a project."""
        project = self.get_object()

        if request.method == 'GET':
            memberships = project.memberships.select_related('user').all()
            return Response(ProjectMemberSerializer(memberships, many=True).data)

        # POST: Add member
        if project.owner_id != request.user.id:
            return Response(
                {'detail': 'Only the project owner can invite or add members.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = InviteMemberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        target = serializer.validated_data['username_or_email'].strip()
        role = serializer.validated_data.get('role', ProjectMember.ROLE_MEMBER)

        target_user = User.objects.filter(
            Q(username__iexact=target) | Q(email__iexact=target)
        ).first()

        if not target_user:
            return Response(
                {'detail': f'No user found matching "{target}".'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if project.memberships.filter(user=target_user).exists():
            return Response(
                {'detail': f'{target_user.username} is already a member of this project.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        membership = ProjectMember.objects.create(
            project=project,
            user=target_user,
            role=role,
        )

        return Response(
            ProjectMemberSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['delete'], url_path=r'members/(?P<user_id>[0-9]+)')
    def remove_member(self, request, pk=None, user_id=None):
        """Remove a member from the project."""
        project = self.get_object()

        if project.owner_id != request.user.id:
            return Response(
                {'detail': 'Only the project owner can remove members.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if int(user_id) == project.owner_id:
            return Response(
                {'detail': 'The project owner cannot be removed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        membership = project.memberships.filter(user_id=user_id).first()
        if not membership:
            return Response(
                {'detail': 'Member not found in this project.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        membership.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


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

        is_overdue_param = self.request.query_params.get('is_overdue')
        if is_overdue_param is not None:
            if is_overdue_param.lower() in ('true', '1'):
                qs = qs.filter(
                    due_date__isnull=False,
                    due_date__lt=timezone.now(),
                ).exclude(status=Task.STATUS_DONE)
            elif is_overdue_param.lower() in ('false', '0'):
                qs = qs.filter(
                    Q(due_date__isnull=True)
                    | Q(due_date__gte=timezone.now())
                    | Q(status=Task.STATUS_DONE)
                )

        return qs

    def perform_create(self, serializer):
        serializer.save(creator=self.request.user)


class CommentViewSet(viewsets.ModelViewSet):
    """
    ModelViewSet providing list, creation, and deletion of task comments.
    """

    serializer_class = CommentSerializer
    permission_classes = (IsAuthenticated, IsCommentAuthorOrProjectOwner)

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Comment.objects.none()

        qs = (
            Comment.objects.filter(
                Q(task__project__owner=user) | Q(task__project__members=user)
            )
            .select_related('author', 'task')
            .distinct()
        )

        task_id = self.request.query_params.get('task')
        if task_id:
            qs = qs.filter(task_id=task_id)

        return qs

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)
