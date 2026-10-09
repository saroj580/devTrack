from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.views import APIView

from .models import Comment, Project, Task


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


class IsProjectMemberForTask(permissions.BasePermission):
    """
    Object-level permission allowing users to view or mutate a task only if
    they belong to the parent Project (as owner or member).
    """

    def has_object_permission(self, request: Request, view: APIView, obj: Task) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False

        project = obj.project
        return project.owner_id == user.id or project.members.filter(id=user.id).exists()


class IsCommentAuthorOrProjectOwner(permissions.BasePermission):
    """
    Object-level permission allowing:
    - Members of the task's project to view comments.
    - Only comment author or project owner to delete the comment.
    """

    def has_object_permission(self, request: Request, view: APIView, obj: Comment) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False

        project = obj.task.project
        is_member = project.owner_id == user.id or project.members.filter(id=user.id).exists()
        if not is_member:
            return False

        if request.method in permissions.SAFE_METHODS:
            return True

        return obj.author_id == user.id or project.owner_id == user.id
