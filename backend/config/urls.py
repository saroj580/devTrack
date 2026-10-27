"""
URL configuration for DevTrack backend project.
"""

from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from projects.views import CommentViewSet, SubtaskViewSet, TaskViewSet
from users.views import (
    CustomTokenObtainPairView,
    GitHubAuthUrlView,
    GitHubAuthView,
    GoogleAuthUrlView,
    GoogleAuthView,
    RegisterView,
    ResendVerificationView,
    VerifyEmailView,
)

task_router = DefaultRouter()
task_router.register(r'', TaskViewSet, basename='task')

comment_router = DefaultRouter()
comment_router.register(r'', CommentViewSet, basename='comment')

subtask_router = DefaultRouter()
subtask_router.register(r'', SubtaskViewSet, basename='subtask')

urlpatterns = [
    path('admin/', admin.site.urls),

    # JWT Authentication Endpoints
    path('api/token/', CustomTokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/register/', RegisterView.as_view(), name='auth_register'),
    path('api/auth/register/', RegisterView.as_view(), name='auth_register_alias'),
    path('api/auth/verify-email/', VerifyEmailView.as_view(), name='auth_verify_email'),
    path('api/auth/resend-verification/', ResendVerificationView.as_view(), name='auth_resend_verification'),

    # Google OAuth Endpoints
    path('api/auth/google/', GoogleAuthView.as_view(), name='google_auth'),
    path('api/auth/google/url/', GoogleAuthUrlView.as_view(), name='google_auth_url'),

    # GitHub OAuth Endpoints
    path('api/auth/github/', GitHubAuthView.as_view(), name='github_auth'),
    path('api/auth/github/url/', GitHubAuthUrlView.as_view(), name='github_auth_url'),

    # Projects & Nested Router Endpoints
    path('api/projects/', include('projects.urls')),

    # Direct Tasks CRUD Endpoints (/api/tasks/)
    path('api/tasks/', include(task_router.urls)),

    # Direct Comments CRUD Endpoints (/api/comments/)
    path('api/comments/', include(comment_router.urls)),

    # Task checklist / subtask CRUD Endpoints (/api/subtasks/)
    path('api/subtasks/', include(subtask_router.urls)),
]
