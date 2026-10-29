import logging
import re
import secrets

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import validate_email
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Comment, Project, ProjectInvitation, ProjectMember, Subtask, Task
from .pagination import StandardResultsPagination
from .permissions import (
    IsCommentAuthorOrProjectOwner,
    IsProjectMemberForSubtask,
    IsProjectMemberForTask,
    IsProjectOwnerOrMember,
    is_project_admin,
)
from .serializers import (
    AcceptInvitationSerializer,
    ActivityLogSerializer,
    CommentSerializer,
    InviteMemberSerializer,
    ProjectInvitationSerializer,
    ProjectMemberSerializer,
    ProjectSerializer,
    SubtaskSerializer,
    TaskSerializer,
)

User = get_user_model()
logger = logging.getLogger(__name__)


def build_invite_url(invitation: ProjectInvitation) -> str:
    """Frontend link the invitee opens to accept the invitation."""
    frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    return f'{frontend_url}/accept-invite?token={invitation.token}'


def send_invitation_email(invitation: ProjectInvitation) -> bool:
    """
    Send an invitation email to an unregistered or invited user.
    Returns False (instead of raising) when delivery fails, so callers can tell the inviter.
    """
    accept_url = build_invite_url(invitation)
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
    except Exception:
        logger.exception(
            'Failed to send project invitation email to %s. Check EMAIL_* settings '
            '(Gmail requires a 16-character App Password).',
            invitation.email,
        )
        return False
    return True


def invitation_delivery_payload(invitation: ProjectInvitation, email_sent: bool) -> dict:
    """
    Response fields describing whether the invite email went out. When it did not, the
    inviter gets the accept link to share manually; it only works for the invited email.
    """
    if email_sent:
        return {'email_sent': True}
    return {'email_sent': False, 'invite_link': build_invite_url(invitation)}


class ProjectViewSet(viewsets.ModelViewSet):
    """
    ModelViewSet providing full CRUD operations for Projects,
    plus member management actions.
    """

    serializer_class = ProjectSerializer
    pagination_class = StandardResultsPagination
    permission_classes = (IsAuthenticated, IsProjectOwnerOrMember)

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Project.objects.none()

        return (
            Project.objects.filter(Q(owner=user) | Q(members=user))
            .select_related('owner')
            .prefetch_related('members', 'memberships')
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

        # POST: Invite member (owner/admin access enforced by IsProjectOwnerOrMember)
        serializer = InviteMemberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        target = serializer.validated_data['username_or_email'].strip()
        role = serializer.validated_data.get('role', ProjectMember.ROLE_MEMBER)

        target_user = User.objects.filter(
            Q(username__iexact=target) | Q(email__iexact=target)
        ).first()

        # Case 1: Target user exists — they still receive an invitation and must accept it
        if target_user:
            if project.memberships.filter(user=target_user).exists():
                return Response(
                    {'detail': f'{target_user.username} is already a member of this project.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            invite_email = target_user.email

        # Case 2: Target is not an existing user — validate email format and send invite
        else:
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
            invite_email = target

        invitation = ProjectInvitation.create_or_refresh(
            project=project,
            inviter=request.user,
            email=invite_email,
            role=role,
        )
        email_sent = send_invitation_email(invitation)
        message = (
            f'Invitation email sent to {invitation.email}. They can join using the link sent to their inbox.'
            if email_sent
            else f'Invitation created for {invitation.email}, but the email could not be sent. '
            f'Share the invite link with them directly, or ask an admin to check the email settings.'
        )

        return Response(
            {
                'status': 'invited',
                'id': invitation.id,
                'email': invitation.email,
                'role': invitation.role,
                'message': message,
                'invitation': ProjectInvitationSerializer(invitation).data,
                **invitation_delivery_payload(invitation, email_sent),
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=['get'], url_path='invitations')
    def invitations(self, request, pk=None):
        """List active pending invitations for this project."""
        project = self.get_object()
        if not is_project_admin(project, request.user):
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
        invite = project.invitations.filter(id=invitation_id).first()
        if not invite:
            return Response(
                {'detail': 'Invitation not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        # Accepted or revoked invitations must not be revived
        if invite.status != ProjectInvitation.STATUS_PENDING:
            return Response(
                {'detail': f'This invitation is {invite.status.lower()} and cannot be resent.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        invite.token = secrets.token_urlsafe(32)
        invite.expires_at = timezone.now() + timezone.timedelta(days=7)
        invite.save()
        email_sent = send_invitation_email(invite)
        detail = (
            f'Invitation email resent to {invite.email}.'
            if email_sent
            else f'Invitation renewed for {invite.email}, but the email could not be sent. '
            f'Share the new invite link with them directly.'
        )
        return Response({'detail': detail, **invitation_delivery_payload(invite, email_sent)})

    @action(detail=True, methods=['delete'], url_path=r'invitations/(?P<invitation_id>[0-9]+)')
    def revoke_invitation(self, request, pk=None, invitation_id=None):
        """Revoke a pending project invitation."""
        project = self.get_object()
        invite = project.invitations.filter(id=invitation_id).first()
        if not invite:
            return Response(
                {'detail': 'Invitation not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        if invite.status != ProjectInvitation.STATUS_PENDING:
            return Response(
                {'detail': f'This invitation is {invite.status.lower()} and cannot be revoked.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        invite.status = ProjectInvitation.STATUS_REVOKED
        invite.save()
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['delete'], url_path=r'members/(?P<user_id>[0-9]+)')
    def remove_member(self, request, pk=None, user_id=None):
        """Remove a member from the project."""
        project = self.get_object()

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
        # Tasks may only be assigned to project members
        project.tasks.filter(assignee_id=user_id).update(assignee=None)
        return Response(status=status.HTTP_204_NO_CONTENT)


class TaskViewSet(viewsets.ModelViewSet):
    """
    ModelViewSet providing full CRUD operations for Tasks.
    Ensures users can only access and manipulate tasks belonging to projects
    they own or belong to.
    """

    serializer_class = TaskSerializer
    pagination_class = StandardResultsPagination
    permission_classes = (IsAuthenticated, IsProjectMemberForTask)

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Task.objects.none()

        qs = (
            Task.objects.filter(Q(project__owner=user) | Q(project__members=user))
            .select_related('project', 'assignee', 'creator')
            # Checklist progress for Kanban cards without a query per task
            .annotate(
                subtasks_total_count=Count('subtasks', distinct=True),
                subtasks_completed_count=Count(
                    'subtasks', filter=Q(subtasks__is_completed=True), distinct=True
                ),
            )
            .distinct()
        )

        project_id = self.request.query_params.get('project')
        if project_id:
            if not project_id.isdigit():
                raise DRFValidationError({'project': 'Project filter must be a numeric ID.'})
            qs = qs.filter(project_id=project_id)

        status_param = self.request.query_params.get('status')
        if status_param:
            qs = qs.filter(status=status_param)

        priority_param = self.request.query_params.get('priority')
        if priority_param:
            qs = qs.filter(priority=priority_param)

        search_param = self.request.query_params.get('search', '').strip()
        if search_param:
            search_q = Q(title__icontains=search_param) | Q(description__icontains=search_param)
            # Task keys look like "DT-12"; the number is the task ID
            key_match = re.fullmatch(r'[A-Za-z0-9]{1,5}-(\d+)', search_param)
            if key_match:
                search_q |= Q(id=int(key_match.group(1)))
            qs = qs.filter(search_q)

        assigned_to_me_param = self.request.query_params.get('assigned_to_me', '').lower()
        if assigned_to_me_param in ('true', '1'):
            qs = qs.filter(assignee=user)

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

    @action(detail=True, methods=['get'], url_path='activity')
    def activity(self, request, pk=None):
        """Audit timeline for a task (newest first), visible to project members."""
        task = self.get_object()
        logs = task.activity_logs.select_related('actor')
        page = self.paginate_queryset(logs)
        if page is not None:
            return self.get_paginated_response(ActivityLogSerializer(page, many=True).data)
        return Response(ActivityLogSerializer(logs, many=True).data)


class SubtaskViewSet(viewsets.ModelViewSet):
    """
    CRUD for task checklist items. Any member of the task's project may manage them.
    Filter with ?task=<id>.
    """

    serializer_class = SubtaskSerializer
    pagination_class = StandardResultsPagination
    permission_classes = (IsAuthenticated, IsProjectMemberForSubtask)

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated:
            return Subtask.objects.none()

        qs = (
            Subtask.objects.filter(
                Q(task__project__owner=user) | Q(task__project__members=user)
            )
            .select_related('task__project')
            .distinct()
        )

        task_id = self.request.query_params.get('task')
        if task_id:
            if not task_id.isdigit():
                raise DRFValidationError({'task': 'Task filter must be a numeric ID.'})
            qs = qs.filter(task_id=task_id)

        return qs


class CommentViewSet(viewsets.ModelViewSet):
    """
    ModelViewSet providing list, creation, and deletion of task comments.
    """

    serializer_class = CommentSerializer
    pagination_class = StandardResultsPagination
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

        # The token is only usable by the account it was sent to
        if invitation.email.lower() != user.email.lower():
            return Response(
                {'detail': 'This invitation was sent to a different email address.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        membership, created = ProjectMember.objects.get_or_create(
            project=project,
            user=user,
            defaults={'role': invitation.role},
        )
        # Accepting an invite may promote an existing member but never demote an admin
        if not created and invitation.role == ProjectMember.ROLE_ADMIN and membership.role != ProjectMember.ROLE_ADMIN:
            membership.role = ProjectMember.ROLE_ADMIN
            membership.save(update_fields=['role'])

        invitation.status = ProjectInvitation.STATUS_ACCEPTED
        invitation.save()

        return Response({
            'detail': f'Successfully joined {project.name}!',
            'project_id': project.id,
            'project_name': project.name,
            'role': membership.role,
        })
