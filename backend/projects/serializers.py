from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Project, ProjectMember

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

    class Meta:
        model = Project
        fields = (
            'id',
            'name',
            'description',
            'owner',
            'members_count',
            'is_owner',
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

    def validate_name(self, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise serializers.ValidationError('Project name cannot be empty.')
        return trimmed
