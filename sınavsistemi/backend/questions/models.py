from django.db import models
from exams.models import Exam
from exams.models import ExamSession


class Question(models.Model):
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name='questions', verbose_name='Sınav')
    text = models.TextField(verbose_name='Soru Metni')
    points = models.DecimalField(max_digits=5, decimal_places=2, default=1.00, verbose_name='Puan')
    order = models.IntegerField(default=0, verbose_name='Sıra')
    
    class Meta:
        verbose_name = 'Soru'
        verbose_name_plural = 'Sorular'
        ordering = ['order', 'id']
    
    def __str__(self):
        return f"{self.exam.title} - Soru {self.id}"


class Choice(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='choices', verbose_name='Soru')
    text = models.CharField(max_length=500, verbose_name='Seçenek Metni')
    is_correct = models.BooleanField(default=False, verbose_name='Doğru Cevap')
    order = models.IntegerField(default=0, verbose_name='Sıra')
    
    class Meta:
        verbose_name = 'Seçenek'
        verbose_name_plural = 'Seçenekler'
        ordering = ['order', 'id']
    
    def __str__(self):
        return f"{self.question.id} - {self.text[:50]}"


class Answer(models.Model):
    session = models.ForeignKey(ExamSession, on_delete=models.CASCADE, related_name='answers', verbose_name='Oturum')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='answers', verbose_name='Soru')
    selected_choice = models.ForeignKey(Choice, on_delete=models.CASCADE, null=True, blank=True, 
                                       related_name='selected_answers', verbose_name='Seçilen Cevap')
    is_correct = models.BooleanField(default=False, verbose_name='Doğru mu?')
    points_earned = models.DecimalField(max_digits=5, decimal_places=2, default=0.00, verbose_name='Kazanılan Puan')
    
    class Meta:
        verbose_name = 'Cevap'
        verbose_name_plural = 'Cevaplar'
        unique_together = ['session', 'question']
    
    def __str__(self):
        return f"{self.session.student.username} - {self.question.id}"
    
    def save(self, *args, **kwargs):
        """Cevap kaydedilirken doğruluğunu ve puanını hesapla"""
        if self.selected_choice:
            self.is_correct = self.selected_choice.is_correct
            if self.is_correct:
                self.points_earned = self.question.points
            else:
                self.points_earned = 0
        super().save(*args, **kwargs)
