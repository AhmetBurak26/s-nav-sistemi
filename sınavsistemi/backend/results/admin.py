from django.contrib import admin
from django.contrib import messages
from .models import Grade


@admin.register(Grade)
class GradeAdmin(admin.ModelAdmin):
    list_display = ['student', 'course', 'vize_score', 'final_score', 'vize_weight', 'final_weight', 'final_grade', 'letter_grade', 'updated_at']
    list_filter = ['course', 'letter_grade']
    search_fields = ['student__username', 'course__code']
    
    actions = ['recalculate_grades']
    
    def recalculate_grades(self, request, queryset):
        """Seçili grade kayıtlarını yeniden hesapla"""
        count = 0
        for grade in queryset:
            grade.save()  # save() metodu calculate_final_grade()'i çağıracak
            count += 1
        self.message_user(request, f'{count} grade kaydı yeniden hesaplandı.', messages.SUCCESS)
    recalculate_grades.short_description = 'Seçili notları yeniden hesapla'
