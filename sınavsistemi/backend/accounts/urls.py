from django.urls import path
from . import views

urlpatterns = [
    path('login/', views.login_view, name='login'),
    path('logout/', views.logout_view, name='logout'),
    path('profile/', views.profile_view, name='profile'),
    path('user-department/', views.get_user_department, name='user-department'),
    path('students/', views.students_list, name='students-list'),
    path('preview-credentials/', views.preview_user_credentials, name='preview-credentials'),
]
