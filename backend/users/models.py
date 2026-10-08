from django.contrib.auth.models import AbstractUser


class User(AbstractUser):
    """Project user model; extend with application-specific fields as needed."""
