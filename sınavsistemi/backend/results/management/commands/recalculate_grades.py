from django.core.management.base import BaseCommand
from results.models import Grade


class Command(BaseCommand):
    help = 'Tüm grade kayıtlarını yeniden hesaplar'
    
    def add_arguments(self, parser):
        parser.add_argument(
            '--course',
            type=str,
            help='Sadece belirli bir ders koduna ait notları yeniden hesapla',
        )
        parser.add_argument(
            '--student',
            type=str,
            help='Sadece belirli bir öğrenciye ait notları yeniden hesapla',
        )
    
    def handle(self, *args, **options):
        queryset = Grade.objects.all()
        
        if options['course']:
            queryset = queryset.filter(course__code=options['course'])
            self.stdout.write(f'Sadece {options["course"]} dersine ait notlar yeniden hesaplanacak.')
        
        if options['student']:
            queryset = queryset.filter(student__username=options['student'])
            self.stdout.write(f'Sadece {options["student"]} öğrencisine ait notlar yeniden hesaplanacak.')
        
        count = 0
        for grade in queryset:
            # Ağırlıkları ve puanları kontrol et
            self.stdout.write(f'Grade ID {grade.id}: Vize={grade.vize_score}, Final={grade.final_score}, '
                            f'Vize Weight={grade.vize_weight}, Final Weight={grade.final_weight}')
            
            # save() çağrıldığında calculate_final_grade() otomatik çalışacak
            grade.save()
            
            self.stdout.write(f'  -> Yeni Başarı Notu: {grade.final_grade}')
            count += 1
        
        self.stdout.write(self.style.SUCCESS(f'{count} grade kaydı yeniden hesaplandı.'))

