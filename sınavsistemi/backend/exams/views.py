from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import ValidationError, NotFound, PermissionDenied
from django.utils import timezone
from django.db.models import Avg, Count
from .models import Exam, ExamSession
from .serializers import ExamSerializer, ExamSessionSerializer
from questions.models import Question, Answer
from questions.serializers import QuestionSerializer, AnswerSerializer
from results.models import Grade


class ExamViewSet(viewsets.ModelViewSet):
    """Sınav yönetimi"""
    serializer_class = ExamSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_admin() or user.is_department_head():
            return Exam.objects.all()
        elif user.is_instructor():
            return Exam.objects.filter(created_by=user)
        elif user.is_student():
            # Öğrenci kayıtlı olduğu derslerin sınavlarını görür
            from courses.models import StudentEnrollment
            enrolled_courses = StudentEnrollment.objects.filter(student=user).values_list('course_id', flat=True)
            return Exam.objects.filter(course_id__in=enrolled_courses)
        return Exam.objects.none()
    
    def perform_create(self, serializer):
        # Sadece öğretim üyesi sınav oluşturabilir
        if not self.request.user.is_instructor():
            raise PermissionError('Sadece öğretim üyesi sınav oluşturabilir.')
        serializer.save(created_by=self.request.user)
    
    def perform_update(self, serializer):
        # Sadece öğretim üyesi kendi sınavlarını düzenleyebilir
        exam = self.get_object()
        if not self.request.user.is_instructor():
            raise PermissionError('Sadece öğretim üyesi sınav düzenleyebilir.')
        if exam.created_by != self.request.user:
            raise PermissionError('Bu sınav size ait değil.')
        
        # Sınav bitmişse sadece ağırlık güncellenebilir
        from django.utils import timezone
        now = timezone.now()
        if exam.end_time < now:
            # Sınav bitmiş, sadece weight güncellenebilir
            allowed_fields = ['weight']
            for field in serializer.validated_data:
                if field not in allowed_fields:
                    raise ValidationError(f'Sınav bittikten sonra sadece ağırlık düzenlenebilir. "{field}" alanı düzenlenemez.')
        
        serializer.save()
    
    def destroy(self, request, *args, **kwargs):
        """Sınav silme işlemi"""
        try:
            instance = self.get_object()
        except NotFound:
            return Response(
                {'detail': 'Bu sınav bulunamadı veya size ait değil.'},
                status=status.HTTP_404_NOT_FOUND
            )
        
        self.perform_destroy(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)
    
    def perform_destroy(self, instance):
        # Sadece öğretim üyesi kendi sınavlarını silebilir
        if not self.request.user.is_instructor():
            raise PermissionDenied('Sadece öğretim üyesi sınav silebilir.')
        
        # Sınavın bu kullanıcıya ait olduğunu kontrol et
        if instance.created_by != self.request.user:
            raise NotFound('Bu sınav bulunamadı veya size ait değil.')
        
        instance.delete()
    
    @action(detail=True, methods=['post'])
    def start(self, request, pk=None):
        """Öğrenci sınavı başlatır"""
        exam = self.get_object()
        user = request.user
        
        if not user.is_student():
            return Response({'error': 'Sadece öğrenciler sınav başlatabilir.'}, 
                          status=status.HTTP_403_FORBIDDEN)
        
        # Sınav zamanı kontrolü
        now = timezone.now()
        if now < exam.start_time:
            return Response({'error': 'Sınav henüz başlamadı.'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        if now > exam.end_time:
            return Response({'error': 'Sınav süresi doldu.'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Daha önce başlatılmış mı kontrol et
        try:
            session = ExamSession.objects.get(exam=exam, student=user)
            # Eğer session varsa, durumunu kontrol et
            if session.status == 'completed' or session.status == 'auto_submitted':
                return Response({'error': 'Bu sınavı zaten tamamladınız. Tekrar giremezsiniz.'}, 
                              status=status.HTTP_400_BAD_REQUEST)
            # Eğer session 'started' durumundaysa ve end_time set edilmişse, sınav terk edilmiş demektir
            if session.status == 'started' and session.end_time is not None:
                return Response({'error': 'Bu sınavdan çıktınız. Tekrar giremezsiniz.'}, 
                              status=status.HTTP_400_BAD_REQUEST)
            # Eğer session 'started' durumundaysa ve end_time null ise, devam edebilir
            # (Sınav sayfasına yönlendirilecek)
        except ExamSession.DoesNotExist:
            # Yeni session oluştur
            session = ExamSession.objects.create(
                exam=exam,
                student=user,
                status='started'
            )
        
        # Soruları rastgele getir
        questions = list(Question.objects.filter(exam=exam).order_by('?'))
        
        serializer = ExamSessionSerializer(session)
        question_serializer = QuestionSerializer(questions, many=True)
        
        return Response({
            'session': serializer.data,
            'questions': question_serializer.data,
            'remaining_time': session.calculate_remaining_time()
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['get'])
    def questions(self, request, pk=None):
        """Sınav sorularını getir (öğrenci için)"""
        exam = self.get_object()
        user = request.user
        
        # Oturum kontrolü
        try:
            session = ExamSession.objects.get(exam=exam, student=user)
        except ExamSession.DoesNotExist:
            return Response({'error': 'Sınav oturumu bulunamadı. Önce sınavı başlatın.'}, 
                          status=status.HTTP_404_NOT_FOUND)
        
        if session.status != 'started':
            return Response({'error': 'Sınav tamamlandı.'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Soruları rastgele getir
        questions = Question.objects.filter(exam=exam).order_by('?')
        serializer = QuestionSerializer(questions, many=True)
        
        return Response({
            'questions': serializer.data,
            'remaining_time': session.calculate_remaining_time()
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        """Sınavı gönder"""
        try:
            exam = self.get_object()
            user = request.user
            
            if not user.is_student():
                return Response({'error': 'Sadece öğrenciler sınav gönderebilir.'}, 
                              status=status.HTTP_403_FORBIDDEN)
            
            try:
                session = ExamSession.objects.get(exam=exam, student=user)
            except ExamSession.DoesNotExist:
                return Response({'error': 'Sınav oturumu bulunamadı.'}, 
                              status=status.HTTP_404_NOT_FOUND)
            
            if session.status != 'started':
                return Response({'error': 'Sınav zaten tamamlandı.'}, 
                              status=status.HTTP_400_BAD_REQUEST)
            
            # Cevapları kaydet
            answers_data = request.data.get('answers', [])
            total_score = 0.0  # Float olarak başlat
            
            # Önce tüm soruların toplam puanını hesapla
            all_questions = Question.objects.filter(exam=exam)
            total_points = sum(float(q.points) for q in all_questions)
            
            for answer_data in answers_data:
                question_id = answer_data.get('question_id')
                choice_id = answer_data.get('choice_id')
                
                try:
                    question = Question.objects.get(id=question_id, exam=exam)
                    choice = None
                    if choice_id:
                        choice = question.choices.get(id=choice_id)
                    
                    answer, created = Answer.objects.get_or_create(
                        session=session,
                        question=question,
                        defaults={'selected_choice': choice}
                    )
                    if not created:
                        answer.selected_choice = choice
                        answer.save()
                    
                    # Decimal'i float'a dönüştür
                    points = answer.points_earned
                    if points is None:
                        points = 0.0
                    else:
                        points = float(points)
                    total_score += points
                except Exception as e:
                    import traceback
                    print(f"Error processing answer: {e}")
                    print(traceback.format_exc())
                    continue
            
            # Puanı hesapla (toplam puan üzerinden, 100 üzerinden değil)
            score = float(total_score)
            
            session.score = score
            session.status = 'completed'
            session.end_time = timezone.now()
            session.save()
            
            # Grade kaydını güncelle
            grade, created = Grade.objects.get_or_create(
                student=user,
                course=exam.course
            )
            
            if exam.exam_type == 'vize':
                grade.vize_score = score
                grade.vize_weight = exam.weight
            elif exam.exam_type == 'final':
                grade.final_score = score
                grade.final_weight = exam.weight
            
            grade.save()
            
            # Session serializer'ı güvenli bir şekilde kullan
            try:
                session_data = ExamSessionSerializer(session).data
            except Exception as e:
                import traceback
                print(f"Error serializing session: {e}")
                print(traceback.format_exc())
                session_data = {
                    'id': session.id,
                    'status': session.status,
                    'score': str(session.score) if session.score else None
                }
            
            return Response({
                'message': 'Sınav başarıyla gönderildi.',
                'score': score,
                'session': session_data
            }, status=status.HTTP_200_OK)
        except Exception as e:
            import traceback
            error_msg = str(e)
            print(f"Submit exam error: {error_msg}")
            print(traceback.format_exc())
            return Response({
                'error': f'Sınav gönderilirken bir hata oluştu: {error_msg}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    @action(detail=True, methods=['post'])
    def abandon(self, request, pk=None):
        """Öğrenci sınavdan çıktığında session'ı tamamlanmış olarak işaretle"""
        exam = self.get_object()
        user = request.user
        
        if not user.is_student():
            return Response({'error': 'Sadece öğrenciler bu işlemi yapabilir.'}, 
                          status=status.HTTP_403_FORBIDDEN)
        
        try:
            session = ExamSession.objects.get(exam=exam, student=user)
        except ExamSession.DoesNotExist:
            return Response({'error': 'Sınav oturumu bulunamadı.'}, 
                          status=status.HTTP_404_NOT_FOUND)
        
        # Sadece 'started' durumundaki session'lar terk edilebilir
        if session.status != 'started':
            return Response({'error': 'Bu sınav zaten tamamlandı.'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Session'ı tamamlanmış olarak işaretle (score null kalacak)
        session.status = 'completed'
        session.end_time = timezone.now()
        session.save()
        
        return Response({
            'message': 'Sınav terk edildi. Tekrar giremezsiniz.',
            'session': ExamSessionSerializer(session).data
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['get'])
    def view_questions(self, request, pk=None):
        """Geçmiş sınav sorularını görüntüle (öğrenci için, sadece görüntüleme)"""
        exam = self.get_object()
        user = request.user
        
        if not user.is_student():
            return Response({'error': 'Bu işlem sadece öğrenciler için geçerlidir.'}, 
                          status=status.HTTP_403_FORBIDDEN)
        
        # Sınavın geçmiş olup olmadığını kontrol et
        if exam.end_time > timezone.now():
            return Response({'error': 'Bu sınav henüz bitmemiş.'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Öğrencinin bu sınava katıldığını kontrol et
        try:
            session = ExamSession.objects.get(exam=exam, student=user)
        except ExamSession.DoesNotExist:
            return Response({'error': 'Bu sınava katılmadınız.'}, 
                          status=status.HTTP_404_NOT_FOUND)
        
        # Soruları getir (choices ile birlikte)
        questions = Question.objects.filter(exam=exam).prefetch_related('choices').order_by('order', 'id')
        question_serializer = QuestionSerializer(questions, many=True)
        
        # Öğrencinin verdiği cevapları da getir
        answers = Answer.objects.filter(session=session)
        answer_dict = {answer.question.id: answer.selected_choice.id for answer in answers if answer.selected_choice}
        
        # Doğru cevapları önceden hesapla
        questions_list = list(questions)
        correct_answers_dict = {}
        for question_obj in questions_list:
            correct_choice = next((c for c in question_obj.choices.all() if c.is_correct), None)
            if correct_choice:
                correct_answers_dict[question_obj.id] = correct_choice.id
            else:
                correct_answers_dict[question_obj.id] = None
        
        # Her soru için öğrencinin cevabını ve doğru cevabı ekle
        questions_data = question_serializer.data
        for question_data in questions_data:
            question_id = question_data['id']
            # Öğrencinin cevabı
            if question_id in answer_dict:
                question_data['student_answer'] = answer_dict[question_id]
            else:
                question_data['student_answer'] = None
            
            # Doğru cevabı ekle
            question_data['correct_answer'] = correct_answers_dict.get(question_id)
        
        return Response({
            'questions': questions_data,
            'exam': ExamSerializer(exam).data
        }, status=status.HTTP_200_OK)
    
    @action(detail=True, methods=['get'])
    def results(self, request, pk=None):
        """Sınav sonuçlarını getir"""
        exam = self.get_object()
        user = request.user
        
        if user.is_student():
            # Öğrenci sadece kendi sonucunu görür
            try:
                session = ExamSession.objects.get(exam=exam, student=user)
                # Tüm öğrencilerin puanlarını topla ve ortalama hesapla
                all_sessions = ExamSession.objects.filter(exam=exam)
                total_students = all_sessions.count()
                total_score = sum(float(s.score) if s.score is not None else 0 for s in all_sessions)
                avg_score = total_score / total_students if total_students > 0 else 0
                
                return Response({
                    'my_score': session.score,
                    'average_score': float(avg_score),
                    'session': ExamSessionSerializer(session).data
                }, status=status.HTTP_200_OK)
            except ExamSession.DoesNotExist:
                return Response({'error': 'Sınav sonucu bulunamadı.'}, 
                              status=status.HTTP_404_NOT_FOUND)
        else:
            # Öğretim üyesi tüm sonuçları görür
            sessions = ExamSession.objects.filter(exam=exam)
            total_students = sessions.count()
            
            # Tüm puanları topla (null olanlar 0 olarak sayılır)
            total_score = sum(float(session.score) if session.score is not None else 0 for session in sessions)
            
            # Ortalama hesapla: toplam puan / öğrenci sayısı
            avg_score = total_score / total_students if total_students > 0 else 0
            
            stats = {
                'avg_score': avg_score,
                'total_students': total_students
            }
            
            serializer = ExamSessionSerializer(sessions, many=True)
            return Response({
                'results': serializer.data,
                'statistics': stats
            }, status=status.HTTP_200_OK)


class ExamSessionViewSet(viewsets.ReadOnlyModelViewSet):
    """Sınav oturumu görüntüleme"""
    serializer_class = ExamSessionSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        user = self.request.user
        if user.is_student():
            return ExamSession.objects.filter(student=user)
        elif user.is_instructor():
            return ExamSession.objects.filter(exam__created_by=user)
        elif user.is_admin() or user.is_department_head():
            return ExamSession.objects.all()
        return ExamSession.objects.none()
