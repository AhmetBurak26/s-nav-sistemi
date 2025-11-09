from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework import serializers as drf_serializers
from .models import Question, Choice
from .serializers import (
    QuestionSerializer, QuestionSerializerForInstructor,
    ChoiceSerializer, ChoiceSerializerForInstructor
)
from exams.models import Exam


class QuestionViewSet(viewsets.ModelViewSet):
    """Soru yönetimi"""
    permission_classes = [IsAuthenticated]
    
    def get_serializer_class(self):
        user = self.request.user
        if user.is_instructor() or user.is_admin():
            return QuestionSerializerForInstructor
        return QuestionSerializer
    
    def get_queryset(self):
        user = self.request.user
        exam_id = self.request.query_params.get('exam_id')
        
        if exam_id:
            queryset = Question.objects.filter(exam_id=exam_id)
        else:
            queryset = Question.objects.all()
        
        # Öğretim üyesi sadece kendi sınavlarının sorularını görür
        if user.is_instructor():
            queryset = queryset.filter(exam__created_by=user)
        
        return queryset
    
    def perform_create(self, serializer):
        # Sadece öğretim üyesi soru ekleyebilir
        if not self.request.user.is_instructor():
            raise PermissionError('Sadece öğretim üyesi soru ekleyebilir.')
        
        # exam_id kontrolü
        exam_id = self.request.data.get('exam_id')
        if not exam_id:
            raise drf_serializers.ValidationError({'exam_id': 'Bu alan zorunlu.'})
        
        # Exam'in bu öğretim üyesine ait olduğunu kontrol et
        try:
            exam = Exam.objects.get(id=exam_id, created_by=self.request.user)
        except Exam.DoesNotExist:
            raise drf_serializers.ValidationError({'exam_id': 'Bu sınav size ait değil veya bulunamadı.'})
        
        # Question'ı oluştur (serializer.create exam'ı set edecek)
        question = serializer.save()
        
        # Choices'ı oluştur
        choices_data = self.request.data.get('choices', [])
        if choices_data:
            for choice_data in choices_data:
                choice_text = choice_data.get('text', '').strip()
                if choice_text:  # Sadece dolu seçenekleri ekle
                    Choice.objects.create(
                        question=question,
                        text=choice_text,
                        is_correct=choice_data.get('is_correct', False),
                        order=choice_data.get('order', 0)
                    )
    
    def perform_update(self, serializer):
        # Sadece öğretim üyesi soru güncelleyebilir
        if not self.request.user.is_instructor():
            raise PermissionError('Sadece öğretim üyesi soru güncelleyebilir.')
        
        # Question'ı güncelle
        question = serializer.save()
        
        # Choices'ı güncelle (önce mevcut olanları sil, sonra yenilerini oluştur)
        choices_data = self.request.data.get('choices', [])
        if choices_data is not None:  # None değilse (boş array de olabilir)
            # Mevcut seçenekleri sil
            Choice.objects.filter(question=question).delete()
            
            # Yeni seçenekleri oluştur
            for choice_data in choices_data:
                choice_text = choice_data.get('text', '').strip()
                if choice_text:  # Sadece dolu seçenekleri ekle
                    Choice.objects.create(
                        question=question,
                        text=choice_text,
                        is_correct=choice_data.get('is_correct', False),
                        order=choice_data.get('order', 0)
                    )