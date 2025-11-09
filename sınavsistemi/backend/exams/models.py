from django.db import models
from django.utils import timezone
from accounts.models import CustomUser
from courses.models import Course


class Exam(models.Model):
    EXAM_TYPE_CHOICES = [
        ('vize', 'Vize'),
        ('final', 'Final'),
    ]
    
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='exams', verbose_name='Ders')
    exam_type = models.CharField(max_length=10, choices=EXAM_TYPE_CHOICES, verbose_name='Sınav Tipi')
    title = models.CharField(max_length=200, verbose_name='Başlık')
    start_time = models.DateTimeField(verbose_name='Başlangıç Zamanı')
    end_time = models.DateTimeField(verbose_name='Bitiş Zamanı')
    duration_minutes = models.IntegerField(default=10, verbose_name='Süre (Dakika)')
    weight = models.DecimalField(max_digits=5, decimal_places=2, default=50.00, 
                                 verbose_name='Ağırlık (%)', help_text='Sınavın ders notuna etkisi')
    created_by = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='created_exams',
                                   limit_choices_to={'role': 'instructor'}, verbose_name='Oluşturan')
    created_at = models.DateTimeField(auto_now_add=True, verbose_name='Oluşturulma Tarihi')
    
    class Meta:
        verbose_name = 'Sınav'
        verbose_name_plural = 'Sınavlar'
        ordering = ['-start_time']
    
    def __str__(self):
        return f"{self.course.code} - {self.get_exam_type_display()} - {self.title}"
    
    def is_active(self):
        """Sınav şu anda aktif mi?"""
        now = timezone.now()
        return self.start_time <= now <= self.end_time
    
    def is_past(self):
        """Sınav geçmiş mi?"""
        return timezone.now() > self.end_time


class ExamSession(models.Model):
    STATUS_CHOICES = [
        ('started', 'Başladı'),
        ('completed', 'Tamamlandı'),
        ('auto_submitted', 'Otomatik Gönderildi'),
    ]
    
    exam = models.ForeignKey(Exam, on_delete=models.CASCADE, related_name='sessions', verbose_name='Sınav')
    student = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='exam_sessions',
                                limit_choices_to={'role': 'student'}, verbose_name='Öğrenci')
    start_time = models.DateTimeField(auto_now_add=True, verbose_name='Başlangıç Zamanı')
    end_time = models.DateTimeField(null=True, blank=True, verbose_name='Bitiş Zamanı')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='started', verbose_name='Durum')
    score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, verbose_name='Puan')
    
    class Meta:
        verbose_name = 'Sınav Oturumu'
        verbose_name_plural = 'Sınav Oturumları'
        unique_together = ['exam', 'student']
    
    def __str__(self):
        return f"{self.student.username} - {self.exam.title}"
    
    def calculate_remaining_time(self):
        """Kalan süreyi hesapla (saniye cinsinden)"""
        if self.end_time:
            return 0
        elapsed = timezone.now() - self.start_time
        remaining = (self.exam.duration_minutes * 60) - elapsed.total_seconds()
        return max(0, int(remaining))
    
    def is_time_up(self):
        """Süre doldu mu?"""
        return self.calculate_remaining_time() == 0
