from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'departments', views.DepartmentViewSet, basename='department')
router.register(r'courses', views.CourseViewSet, basename='course')
router.register(r'assignments', views.CourseAssignmentViewSet, basename='assignment')
router.register(r'enrollments', views.StudentEnrollmentViewSet, basename='enrollment')

urlpatterns = [
    path('', include(router.urls)),
    path('courses-by-department/', views.get_courses_by_department, name='courses-by-department'),
]
