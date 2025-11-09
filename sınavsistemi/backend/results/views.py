from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.db.models import Avg, Count
from .models import Grade
from .serializers import GradeSerializer
from courses.models import Course
from accounts.models import CustomUser


class GradeViewSet(viewsets.ReadOnlyModelViewSet):
    """Not görüntüleme"""
    serializer_class = GradeSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_admin() or user.is_department_head():
            return Grade.objects.all()
        elif user.is_instructor():
            # Öğretim üyesi kendi derslerindeki notları görür
            return Grade.objects.filter(
                course__assignments__instructor=user
            ).distinct()
        elif user.is_student():
            return Grade.objects.filter(student=user)
        return Grade.objects.none()
    
    @action(detail=False, methods=['get'])
    def statistics(self, request):
        """İstatistikler (Bölüm Başkanı için)"""
        user = request.user
        
        if not user.is_department_head():
            return Response({'error': 'Sadece bölüm başkanı istatistikleri görebilir.'}, 
                          status=status.HTTP_403_FORBIDDEN)
        
        # Tüm derslerin ortalamaları
        course_stats = Grade.objects.values('course__code', 'course__name').annotate(
            avg_grade=Avg('final_grade'),
            total_students=Count('student')
        )
        
        # Genel istatistikler
        overall_stats = Grade.objects.aggregate(
            avg_grade=Avg('final_grade'),
            total_students=Count('student', distinct=True),
            total_courses=Count('course', distinct=True)
        )
        
        return Response({
            'course_statistics': list(course_stats),
            'overall_statistics': overall_stats
        }, status=status.HTTP_200_OK)
    
    @action(detail=False, methods=['get'])
    def class_averages(self, request):
        """Sınıf ortalamaları (Bölüm Başkanı için)"""
        user = request.user
        
        if not user.is_department_head():
            return Response({'error': 'Sadece bölüm başkanı sınıf ortalamalarını görebilir.'}, 
                          status=status.HTTP_403_FORBIDDEN)
        
        # Sınıf bazında ortalamalar
        class_stats = []
        for class_year in [1, 2, 3, 4]:
            # Bu sınıftaki öğrencilerin notlarını al
            grades = Grade.objects.filter(student__class_year=class_year, final_grade__isnull=False)
            
            if grades.exists():
                avg_grade = grades.aggregate(avg=Avg('final_grade'))['avg']
                student_count = CustomUser.objects.filter(role='student', class_year=class_year).count()
                course_count = grades.values('course').distinct().count()
                
                class_stats.append({
                    'class_year': class_year,
                    'class_year_display': f'{class_year}. Sınıf',
                    'average_grade': float(avg_grade) if avg_grade else 0,
                    'student_count': student_count,
                    'course_count': course_count
                })
        
        return Response({
            'class_statistics': class_stats
        }, status=status.HTTP_200_OK)
