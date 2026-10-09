from django.db.models import Q
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import Project, ProjectMember
from .permissions import IsProjectOwnerOrMember
from .serializers import ProjectSerializer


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
