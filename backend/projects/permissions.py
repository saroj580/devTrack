from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.views import APIView

from .models import Comment, Project, ProjectMember, Subtask, Task


def is_project_admin(project: Project, user) -> bool:
    """True if the user owns the project or holds the ADMIN role in it."""
    return (
        project.owner_id == user.id
        or project.memberships.filter(user=user, role=ProjectMember.ROLE_ADMIN).exists()
    )


class IsProjectOwnerOrMember(permissions.BasePermission):
    """
    Object-level permission allowing:
    - Owners & Members to view/retrieve project details.
    - Owners & Admins to update the project and manage members/invitations.
    - Only project owners to delete the project.
    """

    def has_object_permission(self, request: Request, view: APIView, obj: Project) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False

        # Read permissions are allowed to project owner or assigned members
        if request.method in permissions.SAFE_METHODS:
            return obj.owner_id == user.id or obj.members.filter(id=user.id).exists()

        # Deleting the whole project is reserved for the owner
        if getattr(view, 'action', None) == 'destroy':
            return obj.owner_id == user.id

        return is_project_admin(obj, user)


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
    - Only the comment author to edit the comment.
    - The comment author or a project owner/admin to delete the comment.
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

        # Only the author may edit a comment; owners/admins may moderate by deleting it
        if request.method == 'DELETE':
            return obj.author_id == user.id or is_project_admin(project, user)
        return obj.author_id == user.id


class IsProjectMemberForSubtask(permissions.BasePermission):
    """
    Object-level permission allowing any member of the parent task's project
    to view, toggle, edit or delete its subtasks.
    """

    def has_object_permission(self, request: Request, view: APIView, obj: Subtask) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False

        project = obj.task.project
        return project.owner_id == user.id or project.members.filter(id=user.id).exists()
