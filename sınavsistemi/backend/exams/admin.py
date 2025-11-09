from django.contrib import admin
from .models import Exam, ExamSession


@admin.register(Exam)
class ExamAdmin(admin.ModelAdmin):
    list_display = ['__str__', 'title', 'course', 'exam_type', 'start_time', 'end_time', 'duration_minutes', 'weight', 'created_by']
    list_display_links = ['__str__', 'title']  # Hem __str__ hem title'a tıklanabilir
    list_filter = ['exam_type', 'course', 'created_by']
    search_fields = ['title', 'course__code']
    date_hierarchy = 'start_time'


@admin.register(ExamSession)
class ExamSessionAdmin(admin.ModelAdmin):
    list_display = ['student', 'exam', 'start_time', 'end_time', 'status', 'score']
    list_filter = ['status', 'exam']
    search_fields = ['student__username', 'exam__title']
