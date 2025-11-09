from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import CustomUser


class UserSerializer(serializers.ModelSerializer):
    # Department için nested serializer - lazy import ile circular import'u önle
    department = serializers.SerializerMethodField()
    
    class Meta:
        model = CustomUser
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role', 'department', 'department_id', 'student_number', 'class_year']
        read_only_fields = ['id']
    
    def get_department(self, obj):
        """Department bilgisini serialize et"""
        if obj.department:
            return {
                'id': obj.department.id,
                'name': obj.department.name,
                'code': obj.department.code
            }
        return None
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        from courses.models import Department
        # department_id field'ını dinamik olarak ekle
        self.fields['department_id'] = serializers.PrimaryKeyRelatedField(
            queryset=Department.objects.all(),
            source='department',
            write_only=True,
            required=False,
            allow_null=True
        )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    
    def validate(self, attrs):
        email = attrs.get('email')
        password = attrs.get('password')
        
        if email and password:
            # Email ile kullanıcıyı bul
            try:
                user = CustomUser.objects.get(email=email)
            except CustomUser.DoesNotExist:
                raise serializers.ValidationError({
                    'non_field_errors': ['E-posta veya şifre hatalı.']
                })
            
            # Şifreyi kontrol et
            if not user.check_password(password):
                raise serializers.ValidationError({
                    'non_field_errors': ['E-posta veya şifre hatalı.']
                })
            
            if not user.is_active:
                raise serializers.ValidationError({
                    'non_field_errors': ['Kullanıcı hesabı devre dışı.']
                })
            attrs['user'] = user
        else:
            raise serializers.ValidationError({
                'non_field_errors': ['E-posta ve şifre gereklidir.']
            })
        
        return attrs

