from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.views import APIView

from .models import Project


class IsProjectOwnerOrMember(permissions.BasePermission):
    """
    Object-level permission allowing:
    - Owners & Members to view/retrieve project details.
    - Only project owners to update or delete the project.
    """

    def has_object_permission(self, request: Request, view: APIView, obj: Project) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False

        # Read permissions are allowed to project owner or assigned members
        if request.method in permissions.SAFE_METHODS:
            return obj.owner_id == user.id or obj.members.filter(id=user.id).exists()

        # Write/Update/Delete permissions are restricted to the owner
        return obj.owner_id == user.id
