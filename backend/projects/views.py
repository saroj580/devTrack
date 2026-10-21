import logging
import secrets

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db.models import Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Comment, Project, ProjectInvitation, ProjectMember, Task
from .permissions import (
    IsCommentAuthorOrProjectOwner,
    IsProjectMemberForTask,
    IsProjectOwnerOrMember,
)
from .serializers import (
    AcceptInvitationSerializer,
    CommentSerializer,
    InviteMemberSerializer,
    ProjectInvitationSerializer,
    ProjectMemberSerializer,
    ProjectSerializer,
    TaskSerializer,
)

User = get_user_model()
logger = logging.getLogger(__name__)


def send_invitation_email(invitation: ProjectInvitation) -> None:
    """Send an invitation email to an unregistered or invited user."""
    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    accept_url = f'{frontend_url}/accept-invite?token={invitation.token}'
    project_name = invitation.project.name
    inviter_name = invitation.inviter.username

    subject = f"[DevTrack] You've been invited to join {project_name}"
    message = (
        f"Hello,\n\n"
        f"{inviter_name} has invited you to collaborate on the project \"{project_name}\" "
        f"on DevTrack as a {invitation.role.lower()}.\n\n"
        f"To accept this invitation and get started, click the link below:\n"
        f"{accept_url}\n\n"
        f"This invitation link will expire in 7 days. If you don't have a DevTrack account yet, "
        f"you will be prompted to create one when you click the link.\n\n"
        f"Happy collaborating!\n"
        f"The DevTrack Team\n"
    )
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[invitation.email],
            fail_silently=False,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning('Failed to send project invitation email to %s: %s', invitation.email, exc)


def send_added_to_project_email(project: Project, inviter, user) -> None:
    """Send a notification email to an existing user added to a project."""
    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    project_url = f'{frontend_url}/projects/{project.id}'
    subject = f"[DevTrack] You were added to {project.name}"
    message = (
        f"Hello {user.username},\n\n"
        f"{inviter.username} added you to the project \"{project.name}\" on DevTrack.\n\n"
        f"You can view the project and your assigned tasks here:\n"
        f"{project_url}\n\n"
        f"Happy collaborating!\n"
        f"The DevTrack Team\n"
    )
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning('Failed to send project addition email to %s: %s', user.email, exc)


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

        # POST: Add or invite member
        is_admin_or_owner = (
            project.owner_id == request.user.id
            or project.memberships.filter(user=request.user, role=ProjectMember.ROLE_ADMIN).exists()
        )
        if not is_admin_or_owner:
            return Response(
                {'detail': 'Only the project owner or admins can invite or add members.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = InviteMemberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        target = serializer.validated_data['username_or_email'].strip()
        role = serializer.validated_data.get('role', ProjectMember.ROLE_MEMBER)

        target_user = User.objects.filter(
            Q(username__iexact=target) | Q(email__iexact=target)
        ).first()

        # Case 1: Target user exists in DevTrack
        if target_user:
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
            # Dispatch notification email to the existing user
            send_added_to_project_email(project, request.user, target_user)

            data = ProjectMemberSerializer(membership).data
            data['status'] = 'added'
            data['message'] = f'Successfully added {target_user.username} to {project.name}.'
            return Response(data, status=status.HTTP_201_CREATED)

        # Case 2: Target is not an existing user — validate email format and send invite
        try:
            validate_email(target)
        except ValidationError:
            return Response(
                {
                    'detail': f'No registered user found with username "{target}". '
                    f'To invite someone who has not yet joined DevTrack, please provide a valid email address.'
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        invitation = ProjectInvitation.create_or_refresh(
            project=project,
            inviter=request.user,
            email=target,
            role=role,
        )
        send_invitation_email(invitation)

        return Response(
            {
                'status': 'invited',
                'id': invitation.id,
                'email': invitation.email,
                'role': invitation.role,
                'message': f'Invitation email sent to {invitation.email}. They can join using the link sent to their inbox.',
                'invitation': ProjectInvitationSerializer(invitation).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['get'], url_path='invitations')
    def invitations(self, request, pk=None):
        """List active pending invitations for this project."""
        project = self.get_object()
        is_admin_or_owner = (
            project.owner_id == request.user.id
            or project.memberships.filter(user=request.user, role=ProjectMember.ROLE_ADMIN).exists()
        )
        if not is_admin_or_owner:
            return Response(
                {'detail': 'Only project owners and admins can view invitations.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        invites = project.invitations.filter(
            status=ProjectInvitation.STATUS_PENDING,
            expires_at__gt=timezone.now(),
        )
        return Response(ProjectInvitationSerializer(invites, many=True).data)

    @action(detail=True, methods=['post'], url_path=r'invitations/(?P<invitation_id>[0-9]+)/resend')
    def resend_invitation(self, request, pk=None, invitation_id=None):
        """Resend an active project invitation email."""
        project = self.get_object()
        if project.owner_id != request.user.id:
            return Response(
                {'detail': 'Only the project owner can resend invitations.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        invite = project.invitations.filter(id=invitation_id).first()
        if not invite:
            return Response(
                {'detail': 'Invitation not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        invite.token = secrets.token_urlsafe(32)
        invite.expires_at = timezone.now() + timezone.timedelta(days=7)
        invite.status = ProjectInvitation.STATUS_PENDING
        invite.save()
        send_invitation_email(invite)
        return Response({'detail': f'Invitation email resent to {invite.email}.'})

    @action(detail=True, methods=['delete'], url_path=r'invitations/(?P<invitation_id>[0-9]+)')
    def revoke_invitation(self, request, pk=None, invitation_id=None):
        """Revoke a pending project invitation."""
        project = self.get_object()
        if project.owner_id != request.user.id:
            return Response(
                {'detail': 'Only the project owner can revoke invitations.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        invite = project.invitations.filter(id=invitation_id).first()
        if not invite:
            return Response(
                {'detail': 'Invitation not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        invite.status = ProjectInvitation.STATUS_REVOKED
        invite.save()
        return Response(status=status.HTTP_204_NO_CONTENT)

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


class ValidateInvitationView(APIView):
    """
    Public endpoint to validate an invitation token before accepting or registering.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        token = request.query_params.get('token', '').strip()
        if not token:
            return Response(
                {'valid': False, 'detail': 'Token parameter is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        invitation = (
            ProjectInvitation.objects.filter(token=token)
            .select_related('project', 'inviter')
            .first()
        )
        if not invitation:
            return Response(
                {'valid': False, 'detail': 'Invalid invitation link.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not invitation.is_valid:
            return Response(
                {
                    'valid': False,
                    'detail': 'This invitation has expired or has been revoked.',
                    'status': invitation.status,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            'valid': True,
            'email': invitation.email,
            'project_id': invitation.project.id,
            'project_name': invitation.project.name,
            'project_description': invitation.project.description,
            'inviter_username': invitation.inviter.username,
            'role': invitation.role,
            'expires_at': invitation.expires_at,
        })


class AcceptInvitationView(APIView):
    """
    Endpoint for an authenticated user to accept a project invitation.
    """

    permission_classes = (IsAuthenticated,)

    def post(self, request):
        serializer = AcceptInvitationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = serializer.validated_data['token'].strip()

        invitation = (
            ProjectInvitation.objects.filter(token=token)
            .select_related('project')
            .first()
        )
        if not invitation or not invitation.is_valid:
            return Response(
                {'detail': 'Invalid or expired invitation.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        project = invitation.project
        user = request.user

        # Create or update membership
        membership, created = ProjectMember.objects.get_or_create(
            project=project,
            user=user,
            defaults={'role': invitation.role},
        )
        if not created and membership.role != invitation.role:
            membership.role = invitation.role
            membership.save()

        invitation.status = ProjectInvitation.STATUS_ACCEPTED
        invitation.save()

        return Response({
            'detail': f'Successfully joined {project.name}!',
            'project_id': project.id,
            'project_name': project.name,
            'role': membership.role,
        })
