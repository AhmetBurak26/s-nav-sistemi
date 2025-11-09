from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django.views.decorators.csrf import csrf_exempt
from .models import Department, Course, CourseAssignment, StudentEnrollment
from .serializers import (
    DepartmentSerializer, CourseSerializer, 
    CourseAssignmentSerializer, StudentEnrollmentSerializer
)
from accounts.models import CustomUser


class DepartmentViewSet(viewsets.ReadOnlyModelViewSet):
    """Bölüm görüntüleme (sadece okuma)"""
    queryset = Department.objects.all()
    serializer_class = DepartmentSerializer
    permission_classes = [IsAuthenticated]


class CourseViewSet(viewsets.ModelViewSet):
    """Ders yönetimi"""
    serializer_class = CourseSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_admin() or user.is_department_head():
            # Admin ve Bölüm Başkanı tüm dersleri görür
            return Course.objects.all()
        elif user.is_instructor():
            # Öğretim üyesi sadece kendi derslerini görür
            return Course.objects.filter(assignments__instructor=user).distinct()
        elif user.is_student():
            # Öğrenci kayıtlı olduğu dersleri görür
            return Course.objects.filter(enrollments__student=user).distinct()
        return Course.objects.none()
    
    def perform_create(self, serializer):
        # Sadece admin ders oluşturabilir
        if not self.request.user.is_admin():
            raise PermissionError('Sadece admin ders oluşturabilir.')
        serializer.save()


class CourseAssignmentViewSet(viewsets.ModelViewSet):
    """Ders atama yönetimi"""
    serializer_class = CourseAssignmentSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_admin():
            return CourseAssignment.objects.all()
        elif user.is_instructor():
            return CourseAssignment.objects.filter(instructor=user)
        return CourseAssignment.objects.none()
    
    def perform_create(self, serializer):
        # Sadece admin atama yapabilir
        if not self.request.user.is_admin():
            raise PermissionError('Sadece admin ders ataması yapabilir.')
        serializer.save()


class StudentEnrollmentViewSet(viewsets.ModelViewSet):
    """Öğrenci kayıt yönetimi"""
    serializer_class = StudentEnrollmentSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_admin() or user.is_department_head():
            return StudentEnrollment.objects.all()
        elif user.is_instructor():
            # Öğretim üyesi kendi derslerindeki öğrencileri görür
            return StudentEnrollment.objects.filter(
                course__assignments__instructor=user
            ).distinct()
        elif user.is_student():
            return StudentEnrollment.objects.filter(student=user)
        return StudentEnrollment.objects.none()
    
    def perform_create(self, serializer):
        # Sadece admin kayıt yapabilir
        if not self.request.user.is_admin():
            raise PermissionError('Sadece admin öğrenci kaydı yapabilir.')
        serializer.save()


@api_view(['GET'])
@permission_classes([AllowAny])  # Admin paneli için authentication olmadan erişilebilir
@csrf_exempt
def get_courses_by_department(request):
    """Bölüme göre dersleri getir (admin paneli için)"""
    department_id = request.GET.get('department_id')
    if department_id:
        try:
            department_id = int(department_id)
            courses = Course.objects.filter(departments__id=department_id).distinct()
            serializer = CourseSerializer(courses, many=True)
            return Response(serializer.data)
        except (ValueError, TypeError):
            return Response([], status=status.HTTP_400_BAD_REQUEST)
    return Response([], status=status.HTTP_400_BAD_REQUEST)
