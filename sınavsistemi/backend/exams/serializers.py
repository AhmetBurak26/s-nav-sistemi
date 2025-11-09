from rest_framework import serializers
from .models import Exam, ExamSession
from courses.serializers import CourseSerializer
from accounts.serializers import UserSerializer


class ExamSerializer(serializers.ModelSerializer):
    course = CourseSerializer(read_only=True)
    created_by = UserSerializer(read_only=True)
    
    class Meta:
        model = Exam
        fields = ['id', 'course', 'exam_type', 'title', 'start_time', 'end_time', 
                  'duration_minutes', 'weight', 'created_by', 'created_at']
        read_only_fields = ['created_by', 'created_at', 'course']
        extra_kwargs = {
            'start_time': {'required': False},
            'end_time': {'required': False},
            'duration_minutes': {'required': False},
            'weight': {'required': False}
        }
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Sadece create işlemi için course_id field'ını ekle
        if self.instance is None:  # Create işlemi
            from courses.models import Course
            if self.context.get('request') and hasattr(self.context['request'], 'user'):
                # Öğretim üyesi sadece kendi derslerini görebilir
                if self.context['request'].user.is_instructor():
                    queryset = Course.objects.filter(
                        assignments__instructor=self.context['request'].user
                    )
                else:
                    queryset = Course.objects.all()
            else:
                queryset = Course.objects.all()
            
            self.fields['course_id'] = serializers.PrimaryKeyRelatedField(
                queryset=queryset,
                source='course',
                write_only=True,
                required=True
            )
        else:  # Update işlemi - exam_type ve title değiştirilemez
            self.fields['exam_type'].read_only = True
            self.fields['title'].read_only = True


class ExamSessionSerializer(serializers.ModelSerializer):
    exam = ExamSerializer(read_only=True)
    student = UserSerializer(read_only=True)
    remaining_time = serializers.SerializerMethodField()
    correct_count = serializers.SerializerMethodField()
    incorrect_count = serializers.SerializerMethodField()
    blank_count = serializers.SerializerMethodField()
    total_questions = serializers.SerializerMethodField()
    
    class Meta:
        model = ExamSession
        fields = ['id', 'exam', 'student', 'start_time', 'end_time', 'status', 'score', 
                  'remaining_time', 'correct_count', 'incorrect_count', 'blank_count', 'total_questions']
        read_only_fields = ['student', 'start_time', 'status', 'score']
    
    def get_remaining_time(self, obj):
        return obj.calculate_remaining_time()
    
    def get_correct_count(self, obj):
        """Doğru cevap sayısı"""
        from questions.models import Answer
        return Answer.objects.filter(session=obj, is_correct=True).count()
    
    def get_incorrect_count(self, obj):
        """Yanlış cevap sayısı"""
        from questions.models import Answer
        return Answer.objects.filter(session=obj, selected_choice__isnull=False, is_correct=False).count()
    
    def get_blank_count(self, obj):
        """Boş bırakılan soru sayısı"""
        from questions.models import Answer
        return Answer.objects.filter(session=obj, selected_choice__isnull=True).count()
    
    def get_total_questions(self, obj):
        """Toplam soru sayısı"""
        return obj.exam.questions.count()

