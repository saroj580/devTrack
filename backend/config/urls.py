"""
URL configuration for DevTrack backend project.
"""

from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from projects.views import CommentViewSet, TaskViewSet
from users.views import (
    GitHubAuthUrlView,
    GitHubAuthView,
    GoogleAuthUrlView,
    GoogleAuthView,
    RegisterView,
)

task_router = DefaultRouter()
task_router.register(r'', TaskViewSet, basename='task')

comment_router = DefaultRouter()
comment_router.register(r'', CommentViewSet, basename='comment')

urlpatterns = [
    path('admin/', admin.site.urls),

    # JWT Authentication Endpoints
    path('api/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('api/register/', RegisterView.as_view(), name='auth_register'),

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
]
