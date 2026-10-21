from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user profile representation."""

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'is_email_verified')
        read_only_fields = ('id', 'is_email_verified')


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Custom SimpleJWT serializer that blocks unverified accounts."""

    def validate(self, attrs):
        data = super().validate(attrs)

        if not self.user.is_email_verified:
            raise AuthenticationFailed(
                {
                    'detail': 'Please verify your email before logging in.',
                    'needs_verification': True,
                    'email': self.user.email,
                },
                code='email_not_verified',
            )

        data['user'] = UserSerializer(self.user).data
        return data


class RegisterSerializer(serializers.ModelSerializer):
    """Serializer for user registration."""

    email = serializers.EmailField(required=True)
    password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
        min_length=8,
    )
    invite_token = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        default='',
    )

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password', 'invite_token')

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('A user with this email already exists.')
        return value.lower()

    def create(self, validated_data):
        validated_data.pop('invite_token', '')
        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data['email'],
            password=validated_data['password'],
            is_email_verified=False,
        )
        return user


class VerifyEmailSerializer(serializers.Serializer):
    """Serializer for validating email verification code submission."""

    email = serializers.EmailField(required=True)
    code = serializers.CharField(required=True, min_length=6, max_length=6)


class ResendVerificationSerializer(serializers.Serializer):
    """Serializer for requesting a new verification code."""

    email = serializers.EmailField(required=True)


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


