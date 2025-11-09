from rest_framework import serializers
from django.db.models import Avg
from .models import Grade
from courses.serializers import CourseSerializer
from accounts.serializers import UserSerializer


class GradeSerializer(serializers.ModelSerializer):
    student = UserSerializer(read_only=True)
    course = CourseSerializer(read_only=True)
    class_average = serializers.SerializerMethodField()
    
    class Meta:
        model = Grade
        fields = ['id', 'student', 'course', 'vize_score', 'final_score', 
                  'vize_weight', 'final_weight', 'final_grade', 'letter_grade', 
                  'class_average', 'updated_at']
        read_only_fields = ['final_grade', 'letter_grade', 'updated_at']
    
    def get_class_average(self, obj):
        """Ders için sınıf ortalamasını hesapla"""
        if not obj.course:
            return None
        
        # Bu ders için tüm öğrencilerin final_grade ortalamasını al
        avg = Grade.objects.filter(
            course=obj.course,
            final_grade__isnull=False
        ).aggregate(avg=Avg('final_grade'))['avg']
        
        if avg is not None:
            return float(avg)
        return None

