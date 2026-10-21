from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    AcceptInvitationView,
    CommentViewSet,
    ProjectViewSet,
    TaskViewSet,
    ValidateInvitationView,
)

router = DefaultRouter()
router.register(r'comments', CommentViewSet, basename='comment')
router.register(r'tasks', TaskViewSet, basename='task')
router.register(r'', ProjectViewSet, basename='project')

urlpatterns = [
    path('invitations/validate/', ValidateInvitationView.as_view(), name='invitation_validate'),
    path('invitations/accept/', AcceptInvitationView.as_view(), name='invitation_accept'),
] + router.urls
