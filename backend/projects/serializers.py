from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import (
    ActivityLog,
    Comment,
    Project,
    ProjectInvitation,
    ProjectMember,
    Subtask,
    Task,
)

User = get_user_model()


class ProjectMemberUserSerializer(serializers.ModelSerializer):
    """Minimal representation of a user in project contexts."""

    class Meta:
        model = User
        fields = ('id', 'username', 'email')
        read_only_fields = fields


class ProjectMemberSerializer(serializers.ModelSerializer):
    """Serializer for project memberships."""

    user = ProjectMemberUserSerializer(read_only=True)
    user_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='user',
        write_only=True,
    )

    class Meta:
        model = ProjectMember
        fields = ('id', 'user', 'user_id', 'role', 'joined_at')
        read_only_fields = ('id', 'joined_at')


class ProjectSerializer(serializers.ModelSerializer):
    """Serializer for project representation and CRUD operations."""

    owner = ProjectMemberUserSerializer(read_only=True)
    members_count = serializers.SerializerMethodField()
    is_owner = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()

    class Meta:
        model = Project
        fields = (
            'id',
            'name',
            'description',
            'owner',
            'members_count',
            'is_owner',
            'can_manage',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('id', 'owner', 'created_at', 'updated_at')

    def get_members_count(self, obj: Project) -> int:
        return obj.members.count()

    def get_is_owner(self, obj: Project) -> bool:
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        return obj.owner_id == request.user.id

    def get_can_manage(self, obj: Project) -> bool:
        """True if the requesting user is the owner or an ADMIN of the project."""
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        if obj.owner_id == request.user.id:
            return True
        return any(
            m.user_id == request.user.id and m.role == ProjectMember.ROLE_ADMIN
            for m in obj.memberships.all()
        )

    def validate_name(self, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise serializers.ValidationError('Project name cannot be empty.')
        return trimmed


class TaskProjectSerializer(serializers.ModelSerializer):
    """Minimal representation of parent project in task contexts."""

    class Meta:
        model = Project
        fields = ('id', 'name')
        read_only_fields = fields


class TaskSerializer(serializers.ModelSerializer):
    """
    Serializer for Task CRUD operations with project membership
    validation on assignment.
    """

    project = TaskProjectSerializer(read_only=True)
    project_id = serializers.PrimaryKeyRelatedField(
        queryset=Project.objects.all(),
        source='project',
        write_only=True,
    )
    assignee = ProjectMemberUserSerializer(read_only=True)
    assignee_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='assignee',
        write_only=True,
        required=False,
        allow_null=True,
    )
    creator = ProjectMemberUserSerializer(read_only=True)
    task_key = serializers.ReadOnlyField()
    branch_name = serializers.ReadOnlyField()
    is_overdue = serializers.ReadOnlyField()
    urgency_status = serializers.ReadOnlyField()
    subtasks_total = serializers.SerializerMethodField()
    subtasks_completed = serializers.SerializerMethodField()
    due_date = serializers.DateTimeField(required=False, allow_null=True)
    status = serializers.ChoiceField(
        choices=Task.STATUS_CHOICES,
        default=Task.STATUS_BACKLOG,
    )
    priority = serializers.ChoiceField(
        choices=Task.PRIORITY_CHOICES,
        default=Task.PRIORITY_MEDIUM,
    )

    class Meta:
        model = Task
        fields = (
            'id',
            'task_key',
            'branch_name',
            'is_overdue',
            'urgency_status',
            'subtasks_total',
            'subtasks_completed',
            'title',
            'description',
            'status',
            'priority',
            'project',
            'project_id',
            'assignee',
            'assignee_id',
            'creator',
            'due_date',
            'created_at',
            'updated_at',
        )
        read_only_fields = (
            'id',
            'task_key',
            'branch_name',
            'is_overdue',
            'urgency_status',
            'subtasks_total',
            'subtasks_completed',
            'creator',
            'created_at',
            'updated_at',
        )

    def get_subtasks_total(self, obj: Task) -> int:
        # Annotated by TaskViewSet.get_queryset; fall back to a query for fresh instances
        total = getattr(obj, 'subtasks_total_count', None)
        return total if total is not None else obj.subtasks.count()

    def get_subtasks_completed(self, obj: Task) -> int:
        completed = getattr(obj, 'subtasks_completed_count', None)
        return completed if completed is not None else obj.subtasks.filter(is_completed=True).count()

    def update(self, instance, validated_data):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            # Picked up by projects.signals to attribute the change in the activity log
            instance._activity_actor = request.user
        return super().update(instance, validated_data)

    def validate_title(self, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise serializers.ValidationError('Task title cannot be empty.')
        return trimmed

    def validate(self, attrs):
        project = attrs.get('project') or (self.instance.project if self.instance else None)

        if not project:
            raise serializers.ValidationError({'project_id': 'Project is required.'})

        # Ensure requesting user belongs to the project
        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            user = request.user
            is_member = (
                project.owner_id == user.id
                or project.members.filter(id=user.id).exists()
            )
            if not is_member:
                raise serializers.ValidationError(
                    {'project': 'You must be a member of the project to create or edit tasks.'}
                )

        # Enforce assignment validation: assignee must be project owner or member
        if 'assignee' in attrs and attrs['assignee'] is not None:
            assignee = attrs['assignee']
            is_assignee_member = (
                assignee.id == project.owner_id
                or project.members.filter(id=assignee.id).exists()
            )
            if not is_assignee_member:
                raise serializers.ValidationError(
                    {'assignee': 'Tasks can only be assigned to users who are members of the parent Project.'}
                )

        return attrs


class SubtaskSerializer(serializers.ModelSerializer):
    """Serializer for task checklist items (subtasks / acceptance criteria)."""

    task_id = serializers.PrimaryKeyRelatedField(
        queryset=Task.objects.all(),
        source='task',
        write_only=True,
    )

    class Meta:
        model = Subtask
        fields = ('id', 'task_id', 'title', 'is_completed', 'position', 'created_at', 'updated_at')
        read_only_fields = ('id', 'position', 'created_at', 'updated_at')

    def validate_title(self, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise serializers.ValidationError('Subtask title cannot be empty.')
        return trimmed

    def validate(self, attrs):
        task = attrs.get('task') or (self.instance.task if self.instance else None)
        if not task:
            raise serializers.ValidationError({'task_id': 'Task is required.'})

        # Subtasks cannot be moved to a different task
        if self.instance and 'task' in attrs and attrs['task'].id != self.instance.task_id:
            raise serializers.ValidationError({'task_id': 'A subtask cannot be moved to another task.'})

        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            project = task.project
            is_member = (
                project.owner_id == request.user.id
                or project.members.filter(id=request.user.id).exists()
            )
            if not is_member:
                raise serializers.ValidationError(
                    {'task': 'You must be a member of the project to manage its subtasks.'}
                )
        return attrs

    def create(self, validated_data):
        # Append new items to the end of the checklist
        last = validated_data['task'].subtasks.order_by('-position').first()
        validated_data['position'] = last.position + 1 if last else 0
        return super().create(validated_data)


class ActivityLogSerializer(serializers.ModelSerializer):
    """Read-only serializer for task activity / audit timeline entries."""

    actor = ProjectMemberUserSerializer(read_only=True, allow_null=True)

    class Meta:
        model = ActivityLog
        fields = ('id', 'action', 'actor', 'old_value', 'new_value', 'created_at')
        read_only_fields = fields


class CommentSerializer(serializers.ModelSerializer):
    """Serializer for Task comments."""

    author = ProjectMemberUserSerializer(read_only=True)
    task_id = serializers.PrimaryKeyRelatedField(
        queryset=Task.objects.all(),
        source='task',
        write_only=True,
    )

    class Meta:
        model = Comment
        fields = ('id', 'task_id', 'author', 'content', 'created_at', 'updated_at')
        read_only_fields = ('id', 'author', 'created_at', 'updated_at')

    def validate_content(self, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise serializers.ValidationError('Comment content cannot be empty.')
        return trimmed

    def validate(self, attrs):
        task = attrs.get('task') or (self.instance.task if self.instance else None)
        if not task:
            raise serializers.ValidationError({'task_id': 'Task is required.'})

        request = self.context.get('request')
        if request and request.user and request.user.is_authenticated:
            project = task.project
            is_member = (
                project.owner_id == request.user.id
                or project.members.filter(id=request.user.id).exists()
            )
            if not is_member:
                raise serializers.ValidationError(
                    {'task': 'You must be a member of the project to comment on this task.'}
                )
        return attrs


class InviteMemberSerializer(serializers.Serializer):
    """Serializer for adding/inviting a member to a project."""

    username_or_email = serializers.CharField(required=True)
    role = serializers.ChoiceField(
        choices=ProjectMember.ROLE_CHOICES,
        default=ProjectMember.ROLE_MEMBER,
    )


class ProjectInvitationSerializer(serializers.ModelSerializer):
    """Serializer for listing and managing pending project invitations."""

    inviter = ProjectMemberUserSerializer(read_only=True)
    is_valid = serializers.BooleanField(read_only=True)

    class Meta:
        model = ProjectInvitation
        fields = (
            'id',
            'project',
            'email',
            'role',
            'status',
            'inviter',
            'is_valid',
            'created_at',
            'expires_at',
        )
        read_only_fields = fields


class InvitationDetailsSerializer(serializers.Serializer):
    """Serializer for public validation of an invite token."""

    valid = serializers.BooleanField()
    email = serializers.EmailField()
    project_id = serializers.IntegerField()
    project_name = serializers.CharField()
    project_description = serializers.CharField(allow_blank=True)
    inviter_username = serializers.CharField()
    role = serializers.CharField()


class AcceptInvitationSerializer(serializers.Serializer):
    """Serializer for accepting a project invitation with token."""

    token = serializers.CharField(required=True)

