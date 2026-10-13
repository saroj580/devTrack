from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user profile representation."""

    class Meta:
        model = User
        fields = ('id', 'username', 'email')
        read_only_fields = ('id',)


class RegisterSerializer(serializers.ModelSerializer):
    """Serializer for user registration."""

    email = serializers.EmailField(required=True)
    password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
        min_length=8,
    )

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password')

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value.lower()

    def create(self, validated_data):
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
        )
        return user


class GoogleAuthSerializer(serializers.Serializer):
    """Serializer for verifying Google OAuth authentication payload."""

    id_token = serializers.CharField(required=False, allow_blank=True)
    credential = serializers.CharField(required=False, allow_blank=True)
    code = serializers.CharField(required=False, allow_blank=True)
    redirect_uri = serializers.CharField(required=False, allow_blank=True)

    def validate(self, attrs):
        id_token = attrs.get('id_token') or attrs.get('credential')
        code = attrs.get('code')
        if not id_token and not code:
            raise serializers.ValidationError(
                'Either id_token/credential or authorization code must be provided.'
            )
        return attrs


class GitHubAuthSerializer(serializers.Serializer):
    """Serializer for verifying GitHub OAuth code payload."""

    code = serializers.CharField(required=True)
    redirect_uri = serializers.CharField(required=False, allow_blank=True)

