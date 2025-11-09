# Generated manually
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0001_initial'),
        ('courses', '0002_alter_course_department'),
    ]

    operations = [
        migrations.RemoveField(
            model_name='customuser',
            name='department',
        ),
        migrations.AddField(
            model_name='customuser',
            name='department',
            field=models.ForeignKey(
                blank=True,
                help_text='Bölüm Başkanı için bölüm bilgisi',
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                to='courses.department',
                verbose_name='Bölüm'
            ),
        ),
    ]

