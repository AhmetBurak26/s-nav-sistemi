# Generated manually

from django.db import migrations, models
from django.db.models import Q


def set_default_semester(apps, schema_editor):
    """Mevcut null semester değerlerine varsayılan değer ata"""
    CourseAssignment = apps.get_model('courses', 'CourseAssignment')
    
    # Önce null veya boş string olan kayıtları bul
    null_or_empty = CourseAssignment.objects.filter(
        Q(semester__isnull=True) | Q(semester='')
    )
    
    for assignment in null_or_empty:
        # Aynı instructor ve course için zaten bir kayıt var mı kontrol et
        existing = CourseAssignment.objects.filter(
            instructor=assignment.instructor,
            course=assignment.course
        ).exclude(
            Q(semester__isnull=True) | Q(semester='')
        ).exclude(id=assignment.id).first()
        
        if existing:
            # Eğer zaten bir kayıt varsa, boş olanı sil
            assignment.delete()
        else:
            # Yoksa 'guz' yap
            assignment.semester = 'guz'
            assignment.save()


class Migration(migrations.Migration):

    dependencies = [
        ('courses', '0003_alter_courseassignment_semester_and_more'),
    ]

    operations = [
        # Önce mevcut null değerleri doldur
        migrations.RunPython(set_default_semester, migrations.RunPython.noop),
        # Sonra field'ı zorunlu yap
        migrations.AlterField(
            model_name='courseassignment',
            name='semester',
            field=models.CharField(
                choices=[('guz', 'Güz Dönemi'), ('bahar', 'Bahar Dönemi')],
                help_text='Dönem seçimi zorunludur',
                max_length=20,
                verbose_name='Dönem'
            ),
        ),
    ]

