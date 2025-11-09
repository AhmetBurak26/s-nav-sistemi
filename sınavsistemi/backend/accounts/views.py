from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.authtoken.models import Token
from django.contrib.auth import logout
from django.views.decorators.csrf import csrf_exempt
from django.utils.crypto import get_random_string
from .serializers import LoginSerializer, UserSerializer
from .models import CustomUser
import random


@api_view(['POST'])
@authentication_classes([])  # Authentication'ı devre dışı bırak
@permission_classes([AllowAny])
@csrf_exempt
def login_view(request):
    """Kullanıcı girişi"""
    try:
        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            token, created = Token.objects.get_or_create(user=user)
            return Response({
                'token': token.key,
                'user': UserSerializer(user).data
            }, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    except Exception as e:
        import traceback
        print(f"Login error: {str(e)}")
        print(traceback.format_exc())
        return Response({
            'error': str(e),
            'detail': 'Giriş sırasında bir hata oluştu.'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """Kullanıcı çıkışı"""
    try:
        request.user.auth_token.delete()
    except:
        pass
    logout(request)
    return Response({'message': 'Başarıyla çıkış yapıldı.'}, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def profile_view(request):
    """Kullanıcı profili"""
    return Response(UserSerializer(request.user).data, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([AllowAny])  # Admin paneli için authentication olmadan erişilebilir
@csrf_exempt
def get_user_department(request):
    """Kullanıcının bölüm bilgisini getir (admin paneli için)"""
    user_id = request.GET.get('user_id')
    if user_id:
        try:
            user_id = int(user_id)
            user = CustomUser.objects.get(pk=user_id)
            response_data = {
                'department_id': None,
                'department_name': None,
                'department_code': None,
                'student_number': user.student_number if hasattr(user, 'student_number') else None
            }
            if user.department:
                response_data.update({
                    'department_id': user.department.id,
                    'department_name': user.department.name,
                    'department_code': user.department.code
                })
            return Response(response_data)
        except (ValueError, TypeError, CustomUser.DoesNotExist):
            return Response({
                'error': 'Kullanıcı bulunamadı.'
            }, status=status.HTTP_404_NOT_FOUND)
    return Response({
        'error': 'user_id parametresi gereklidir.'
    }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def students_list(request):
    """Tüm öğrencileri listele (Bölüm Başkanı için)"""
    user = request.user
    
    if not (user.is_admin() or user.is_department_head()):
        return Response({'error': 'Bu işlem için yetkiniz yok.'}, 
                      status=status.HTTP_403_FORBIDDEN)
    
    students = CustomUser.objects.filter(role='student').order_by('class_year', 'username')
    serializer = UserSerializer(students, many=True)
    return Response(serializer.data, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([AllowAny])
@csrf_exempt
def preview_user_credentials(request):
    """Kullanıcı için e-posta, parola ve öğrenci numarası önizlemesi oluştur"""
    username = request.GET.get('username', '').strip()
    role = request.GET.get('role', 'student')
    
    # Role'e göre e-posta oluştur
    if role in ['instructor', 'department_head']:
        # Öğretim üyesi ve Bölüm başkanı için: adsoyad@kocaelisaglik.edu.tr
        import unicodedata
        if username:
            # Türkçe karakterleri değiştir ve küçük harfe çevir
            username_lower = username.lower()
            # Türkçe karakterleri normalize et
            username_normalized = unicodedata.normalize('NFKD', username_lower)
            # ASCII'ye çevir
            username_ascii = username_normalized.encode('ascii', 'ignore').decode('ascii')
            # Boşlukları ve özel karakterleri kaldır
            email_username = ''.join(c for c in username_ascii if c.isalnum())
            if not email_username:  # Eğer email_username boşsa
                email_username = 'user'
            email = f"{email_username}@kocaelisaglik.edu.tr"
        else:
            email_username = 'user'
            email = "user@kocaelisaglik.edu.tr"
        
        student_number = None  # Öğretim üyesi ve bölüm başkanı için öğrenci numarası yok
        
        # E-posta benzersiz olmalı, eğer varsa numara ekle
        base_email = email
        counter = 1
        while CustomUser.objects.filter(email=email).exists():
            email = f"{email_username}{counter}@kocaelisaglik.edu.tr"
            counter += 1
            if counter > 100:  # Güvenlik için limit
                break
    else:
        # Öğrenci için: 22050XXXX@kocaelisaglik.edu.tr formatında
        random_suffix = ''.join([str(random.randint(0, 9)) for _ in range(4)])
        student_number = f"22050{random_suffix}"
        email = f"{student_number}@kocaelisaglik.edu.tr"
        
        # E-posta ve öğrenci numarası benzersiz olmalı, eğer varsa tekrar dene
        max_attempts = 100
        attempts = 0
        while (CustomUser.objects.filter(email=email).exists() or 
               CustomUser.objects.filter(student_number=student_number).exists()) and attempts < max_attempts:
            random_suffix = ''.join([str(random.randint(0, 9)) for _ in range(4)])
            student_number = f"22050{random_suffix}"
            email = f"{student_number}@kocaelisaglik.edu.tr"
            attempts += 1
    
    # Rastgele parola oluştur
    password = get_random_string(length=12)
    
    # Session'a kaydet (form submit edildiğinde kullanmak için)
    request.session['preview_email'] = email
    request.session['preview_password'] = password
    if student_number:
        request.session['preview_student_number'] = student_number
    else:
        request.session.pop('preview_student_number', None)
    
    return Response({
        'email': email,
        'password': password,
        'student_number': student_number
    }, status=status.HTTP_200_OK)