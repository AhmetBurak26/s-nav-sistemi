from django.db import models
from accounts.models import CustomUser


class Department(models.Model):
    name = models.CharField(max_length=100, verbose_name='Bölüm Adı')
    code = models.CharField(max_length=10, unique=True, verbose_name='Bölüm Kodu')
    
    class Meta:
        verbose_name = 'Bölüm'
        verbose_name_plural = 'Bölümler'
        ordering = ['name']
    
    def __str__(self):
        return self.name


class Course(models.Model):
    name = models.CharField(max_length=200, verbose_name='Ders Adı')
    code = models.CharField(max_length=20, unique=True, verbose_name='Ders Kodu')
    credit = models.IntegerField(verbose_name='Kredi')
    departments = models.ManyToManyField(Department, related_name='courses', verbose_name='Bölümler')
    description = models.TextField(blank=True, null=True, verbose_name='Açıklama')
    
    class Meta:
        verbose_name = 'Ders'
        verbose_name_plural = 'Dersler'
        ordering = ['code']
    
    def __str__(self):
        return f"{self.code} - {self.name}"


class CourseAssignment(models.Model):
    """Öğretim üyesi - Ders ataması"""
    SEMESTER_CHOICES = [
        ('guz', 'Güz Dönemi'),
        ('bahar', 'Bahar Dönemi'),
    ]
    
    instructor = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='assigned_courses', 
                                   limit_choices_to={'role': 'instructor'}, verbose_name='Öğretim Üyesi')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='assignments', verbose_name='Ders')
    semester = models.CharField(
        max_length=20, 
        choices=SEMESTER_CHOICES,
        blank=False, 
        null=False, 
        verbose_name='Dönem',
        help_text='Dönem seçimi zorunludur'
    )
    
    class Meta:
        verbose_name = 'Ders Ataması'
        verbose_name_plural = 'Ders Atamaları'
        unique_together = ['instructor', 'course', 'semester']
    
    def __str__(self):
        if hasattr(self, 'course') and self.course:
            return f"{self.instructor.username} - {self.course.code}"
        return f"{self.instructor.username} - (Ders atanmamış)"


class StudentEnrollment(models.Model):
    """Öğrenci - Ders kaydı"""
    SEMESTER_CHOICES = [
        ('guz', 'Güz Dönemi'),
        ('bahar', 'Bahar Dönemi'),
    ]
    
    student = models.ForeignKey(CustomUser, on_delete=models.CASCADE, related_name='enrollments',
                               limit_choices_to={'role': 'student'}, verbose_name='Öğrenci')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='enrollments', verbose_name='Ders')
    semester = models.CharField(
        max_length=20, 
        choices=SEMESTER_CHOICES,
        blank=True, 
        null=True, 
        verbose_name='Dönem'
    )
    enrollment_date = models.DateTimeField(auto_now_add=True, verbose_name='Kayıt Tarihi')
    
    class Meta:
        verbose_name = 'Öğrenci Kaydı'
        verbose_name_plural = 'Öğrenci Kayıtları'
        unique_together = ['student', 'course', 'semester']
    
    def __str__(self):
        return f"{self.student.username} - {self.course.code}"
