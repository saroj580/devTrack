from rest_framework.routers import DefaultRouter

from .views import CommentViewSet, ProjectViewSet, TaskViewSet

router = DefaultRouter()
router.register(r'comments', CommentViewSet, basename='comment')
router.register(r'tasks', TaskViewSet, basename='task')
router.register(r'', ProjectViewSet, basename='project')

urlpatterns = router.urls
