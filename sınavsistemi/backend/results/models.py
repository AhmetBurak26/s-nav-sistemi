from django.db import models
from decimal import Decimal
from accounts.models import CustomUser
from courses.models import Course


class Grade(models.Model):
    student = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='grades',
                               limit_choices_to={'role': 'student'}, verbose_name='Öğrenci')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='grades', verbose_name='Ders')
    vize_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, verbose_name='Vize Puanı')
    final_score = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, verbose_name='Final Puanı')
    vize_weight = models.DecimalField(max_digits=5, decimal_places=2, default=40.00, verbose_name='Vize Ağırlığı (%)')
    final_weight = models.DecimalField(max_digits=5, decimal_places=2, default=60.00, verbose_name='Final Ağırlığı (%)')
    final_grade = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True, verbose_name='Başarı Notu')
    letter_grade = models.CharField(max_length=2, blank=True, null=True, verbose_name='Harf Notu')
    updated_at = models.DateTimeField(auto_now=True, verbose_name='Güncellenme Tarihi')
    
    class Meta:
        verbose_name = 'Not'
        verbose_name_plural = 'Notlar'
        unique_together = ['student', 'course']
    
    def __str__(self):
        return f"{self.student.username} - {self.course.code} - {self.final_grade or 'N/A'}"
    
    def calculate_final_grade(self):
        """Başarı notunu hesapla"""
        if self.vize_score is None and self.final_score is None:
            return None
        
        # Decimal'e dönüştür (float olabilir)
        vize = Decimal(str(self.vize_score)) if self.vize_score is not None else Decimal('0')
        final = Decimal(str(self.final_score)) if self.final_score is not None else Decimal('0')
        
        # Başarı notu: (vize x vize ağırlığı yüzdesi) + (final x final ağırlığı yüzdesi)
        # Ağırlıklar yüzde olarak tutuluyor (örneğin 50, 50), bu yüzden 100'e bölüyoruz
        vize_weight_decimal = Decimal(str(self.vize_weight)) if self.vize_weight is not None else Decimal('0')
        final_weight_decimal = Decimal(str(self.final_weight)) if self.final_weight is not None else Decimal('0')
        
        final_grade = (vize * vize_weight_decimal / Decimal('100')) + (final * final_weight_decimal / Decimal('100'))
        
        # Harf notu hesapla
        if final_grade >= 90:
            letter = 'AA'
        elif final_grade >= 85:
            letter = 'BA'
        elif final_grade >= 80:
            letter = 'BB'
        elif final_grade >= 75:
            letter = 'CB'
        elif final_grade >= 70:
            letter = 'CC'
        elif final_grade >= 65:
            letter = 'DC'
        elif final_grade >= 60:
            letter = 'DD'
        elif final_grade >= 50:
            letter = 'FD'
        else:
            letter = 'FF'
        
        return final_grade, letter
    
    def save(self, *args, **kwargs):
        """Kaydetmeden önce başarı notunu hesapla"""
        result = self.calculate_final_grade()
        if result:
            self.final_grade, self.letter_grade = result
        super().save(*args, **kwargs)
