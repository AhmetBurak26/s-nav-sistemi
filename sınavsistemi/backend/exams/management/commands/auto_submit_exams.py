from django.core.management.base import BaseCommand
from django.utils import timezone
from exams.models import ExamSession
from questions.models import Answer
from results.models import Grade


class Command(BaseCommand):
    help = 'Süresi dolan sınavları otomatik olarak gönderir ve notları hesaplar'
    
    def handle(self, *args, **options):
        now = timezone.now()
        
        # Süresi dolmuş ama henüz tamamlanmamış oturumları bul
        expired_sessions = ExamSession.objects.filter(
            status='started',
            end_time__isnull=True
        )
        
        submitted_count = 0
        
        for session in expired_sessions:
            # Kalan süreyi kontrol et
            remaining = session.calculate_remaining_time()
            
            if remaining == 0:
                # Süre doldu, otomatik gönder
                self.stdout.write(f'Süresi dolan sınav: {session.student.username} - {session.exam.title}')
                
                # Cevapları topla ve puanı hesapla
                answers = Answer.objects.filter(session=session)
                total_score = sum(float(a.points_earned) for a in answers)
                
                # Tüm soruların toplam puanını hesapla
                from questions.models import Question
                all_questions = Question.objects.filter(exam=session.exam)
                total_points = sum(float(q.points) for q in all_questions)
                
                # Puanı hesapla (toplam puan üzerinden, 100 üzerinden değil)
                score = float(total_score)
                
                session.score = score
                session.status = 'auto_submitted'
                session.end_time = now
                session.save()
                
                # Grade kaydını güncelle
                exam = session.exam
                grade, created = Grade.objects.get_or_create(
                    student=session.student,
                    course=exam.course
                )
                
                if exam.exam_type == 'vize':
                    grade.vize_score = score
                    grade.vize_weight = exam.weight
                elif exam.exam_type == 'final':
                    grade.final_score = score
                    grade.final_weight = exam.weight
                
                grade.save()
                
                submitted_count += 1
        
        self.stdout.write(self.style.SUCCESS(f'{submitted_count} sınav otomatik olarak gönderildi.'))

