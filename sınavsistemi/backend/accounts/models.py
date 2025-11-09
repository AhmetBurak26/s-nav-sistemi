from django.contrib.auth.models import AbstractUser
from django.db import models


class CustomUser(AbstractUser):
    # Username field'ını override et - boşluk kabul etsin
    username = models.CharField(
        max_length=150,
        unique=True,
        verbose_name='Ad ve Soyad',
        help_text='Ad ve soyad (boşluk kullanılabilir)',
        validators=[],  # Varsayılan validators'ı kaldır (boşluk kontrolü yapan UnicodeUsernameValidator)
        error_messages={
            'unique': 'Bu kullanıcı adı zaten kullanılıyor.',
        },
    )
    ROLE_CHOICES = [
        ('admin', 'Admin'),
        ('department_head', 'Bölüm Başkanı'),
        ('instructor', 'Öğretim Üyesi'),
        ('student', 'Öğrenci'),
    ]
    
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='student')
    department = models.ForeignKey(
        'courses.Department', 
        on_delete=models.SET_NULL, 
        blank=True, 
        null=True, 
        verbose_name='Bölüm',
        help_text='Bölüm Başkanı için bölüm bilgisi'
    )
    student_number = models.CharField(max_length=20, blank=True, null=True, unique=True, help_text='Öğrenci numarası')
    class_year = models.IntegerField(
        blank=True,
        null=True,
        choices=[(1, '1. Sınıf'), (2, '2. Sınıf'), (3, '3. Sınıf'), (4, '4. Sınıf')],
        verbose_name='Sınıf',
        help_text='Öğrenci sınıfı (1-4)'
    )
    
    class Meta:
        verbose_name = 'Kullanıcı'
        verbose_name_plural = 'Kullanıcılar'
    
    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"
    
    def is_admin(self):
        return self.role == 'admin'
    
    def is_department_head(self):
        return self.role == 'department_head'
    
    def is_instructor(self):
        return self.role == 'instructor'
    
    def is_student(self):
        return self.role == 'student'
