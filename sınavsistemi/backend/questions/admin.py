from django.contrib import admin
from .models import Question, Choice, Answer


class ChoiceInline(admin.TabularInline):
    model = Choice
    extra = 4


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ['id', 'exam', 'text', 'points', 'order']
    list_filter = ['exam']
    search_fields = ['text']
    inlines = [ChoiceInline]


@admin.register(Choice)
class ChoiceAdmin(admin.ModelAdmin):
    list_display = ['question', 'text', 'is_correct', 'order']
    list_filter = ['is_correct', 'question__exam']
    search_fields = ['text']


@admin.register(Answer)
class AnswerAdmin(admin.ModelAdmin):
    list_display = ['session', 'question', 'selected_choice', 'is_correct', 'points_earned']
    list_filter = ['is_correct', 'session__exam']
    search_fields = ['session__student__username']
