from rest_framework import serializers
from .models import Question, Choice, Answer
from exams.serializers import ExamSerializer
from exams.models import Exam


class ChoiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Choice
        fields = ['id', 'text', 'order']
        # is_correct field'ı öğrenci için gizli olmalı


class ChoiceSerializerForInstructor(serializers.ModelSerializer):
    """Öğretim üyesi için doğru cevabı gösteren serializer"""
    class Meta:
        model = Choice
        fields = ['id', 'text', 'is_correct', 'order']


class QuestionSerializer(serializers.ModelSerializer):
    choices = ChoiceSerializer(many=True, read_only=True)
    exam = ExamSerializer(read_only=True)
    
    class Meta:
        model = Question
        fields = ['id', 'exam', 'text', 'points', 'order', 'choices']


class QuestionSerializerForInstructor(serializers.ModelSerializer):
    """Öğretim üyesi için soru serializer'ı"""
    choices = ChoiceSerializerForInstructor(many=True, read_only=True)
    exam_id = serializers.IntegerField(write_only=True, required=True)
    
    class Meta:
        model = Question
        fields = ['id', 'exam', 'exam_id', 'text', 'points', 'order', 'choices']
        read_only_fields = ['exam']
        extra_kwargs = {
            'text': {'required': True},
            'points': {'required': False, 'default': 10}
        }
    
    def create(self, validated_data):
        exam_id = validated_data.pop('exam_id', None)
        if not exam_id:
            raise serializers.ValidationError({'exam_id': 'Bu alan zorunlu.'})
        
        try:
            exam = Exam.objects.get(id=exam_id)
        except Exam.DoesNotExist:
            raise serializers.ValidationError({'exam_id': 'Sınav bulunamadı.'})
        
        validated_data['exam'] = exam
        return super().create(validated_data)


class AnswerSerializer(serializers.ModelSerializer):
    question = QuestionSerializer(read_only=True)
    selected_choice = ChoiceSerializer(read_only=True)
    selected_choice_id = serializers.PrimaryKeyRelatedField(
        queryset=Choice.objects.all(), 
        source='selected_choice', 
        write_only=True,
        required=False,
        allow_null=True
    )
    
    class Meta:
        model = Answer
        fields = ['id', 'session', 'question', 'selected_choice', 'selected_choice_id', 
                  'is_correct', 'points_earned']
        read_only_fields = ['is_correct', 'points_earned']

