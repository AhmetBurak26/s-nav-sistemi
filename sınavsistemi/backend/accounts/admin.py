from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserCreationForm, UserChangeForm
from django import forms
from django.contrib import messages
from django.utils.crypto import get_random_string
from .models import CustomUser
import random


class CustomUserCreationForm(UserCreationForm):
    """Kullanıcı oluşturma formu - username boşluk kabul eder, e-posta ve şifre otomatik oluşturulur"""
    username = forms.CharField(
        label='Ad ve Soyad',
        max_length=150,
        help_text='Ad ve soyad (boşluk kullanılabilir)',
        widget=forms.TextInput(attrs={'placeholder': 'Örn: Ahmet Yılmaz'})
    )
    
    # E-posta ve şifre field'larını kaldırdık - otomatik oluşturulacak
    
    class Meta:
        model = CustomUser
        fields = ('username',)
    
    def __init__(self, *args, **kwargs):
        self.request = kwargs.pop('request', None)
        super().__init__(*args, **kwargs)
        # Password field'larını formdan kaldır
        if 'password1' in self.fields:
            del self.fields['password1']
        if 'password2' in self.fields:
            del self.fields['password2']
    
    def save(self, commit=True):
        # UserCreationForm'un save metodunu kullanmak yerine, doğrudan model instance'ı oluştur
        # Çünkü password1 field'ını kaldırdık ve UserCreationForm.save() password1 bekliyor
        
        # Form'dan username ve diğer field'ları al
        username = self.cleaned_data.get('username')
        
        # Model instance'ı oluştur
        user = self._meta.model(username=username)
        
        # Diğer field'ları form'dan al ve ata (varsa)
        if 'role' in self.cleaned_data:
            user.role = self.cleaned_data.get('role')
        if 'department' in self.cleaned_data:
            user.department = self.cleaned_data.get('department')
        if 'class_year' in self.cleaned_data:
            user.class_year = self.cleaned_data.get('class_year')
        
        # Role bilgisini al
        role = self.cleaned_data.get('role', 'student')
        
        # Session'dan önizleme değerlerini al (varsa)
        if self.request and 'preview_email' in self.request.session:
            email = self.request.session.pop('preview_email')
            password = self.request.session.pop('preview_password')
            student_number = self.request.session.pop('preview_student_number', None)
        else:
            # Session'da yoksa role'e göre oluştur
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
                while CustomUser.objects.filter(email=email).exists() or CustomUser.objects.filter(student_number=student_number).exists():
                    random_suffix = ''.join([str(random.randint(0, 9)) for _ in range(4)])
                    student_number = f"22050{random_suffix}"
                    email = f"{student_number}@kocaelisaglik.edu.tr"
            
            password = get_random_string(length=12)
        
        user.email = email
        if student_number:  # Sadece öğrenci için öğrenci numarası ata
            user.student_number = student_number
        user.set_password(password)
        
        # Parolayı instance'a kaydet (mesajda göstermek için)
        user._generated_password = password
        user._generated_email = email
        user._generated_student_number = student_number
        
        # Instance'ı form'a ata (save_m2m için gerekli)
        self.instance = user
        
        # Instance'ı kaydet
        if commit:
            user.save()
        
        return user
    
    def save_m2m(self):
        """Many-to-many ilişkileri kaydet (Django admin tarafından çağrılır)"""
        # Django admin commit=False ile save'i çağırır, sonra save_m2m'i çağırır
        # Many-to-many field'larını (groups, user_permissions) kaydetmek için
        # ModelForm'un save_m2m metodunu çağır
        from django.forms.models import ModelForm
        # ModelForm'un save_m2m metodunu çağır
        # Bu metod, cleaned_data'dan many-to-many field'larını alır ve kaydeder
        if hasattr(self, 'instance') and self.instance.pk:
            # Many-to-many field'larını kaydet
            for field_name in self._meta.model._meta.many_to_many:
                if field_name in self.cleaned_data:
                    getattr(self.instance, field_name).set(self.cleaned_data[field_name])


class CustomUserChangeForm(UserChangeForm):
    """Kullanıcı düzenleme formu"""
    username = forms.CharField(
        label='Ad ve Soyad',
        max_length=150,
        help_text='Ad ve soyad (boşluk kullanılabilir)'
    )
    
    class Meta:
        model = CustomUser
        fields = '__all__'


@admin.register(CustomUser)
class CustomUserAdmin(UserAdmin):
    form = CustomUserChangeForm
    add_form = CustomUserCreationForm
    
    def get_form(self, request, obj=None, **kwargs):
        """Form'a request'i geçir"""
        if obj is None:  # Yeni kullanıcı ekleniyorsa
            # Form'a request'i geçirmek için form_class'ı override et
            class CustomUserCreationFormWithRequest(CustomUserCreationForm):
                def __init__(self, *args, **kwargs):
                    kwargs['request'] = request
                    super().__init__(*args, **kwargs)
            
            kwargs['form'] = CustomUserCreationFormWithRequest
        return super().get_form(request, obj, **kwargs)
    
    list_display = ['username', 'email', 'role', 'department', 'student_number', 'class_year', 'is_staff', 'is_active']
    list_filter = ['role', 'is_staff', 'is_active']
    
    fieldsets = (
        (None, {'fields': ('username', 'email', 'password')}),
        ('Ek Bilgiler', {'fields': ('role', 'department', 'student_number', 'class_year')}),
        ('İzinler', {
            'fields': ('is_active', 'is_staff', 'is_superuser', 'groups', 'user_permissions'),
        }),
        ('Önemli tarihler', {'fields': ('last_login', 'date_joined')}),
    )
    
    add_fieldsets = (
        (None, {
            'classes': ('wide',),
            'fields': ('username',),
        }),
        ('Ek Bilgiler', {'fields': ('role', 'department', 'class_year')}),
    )
    
    def save_model(self, request, obj, form, change):
        """Kullanıcı kaydedildikten sonra e-posta, öğrenci numarası ve şifreyi göster"""
        if not change:  # Yeni kullanıcı oluşturuluyorsa
            # Form'dan oluşturulan parolayı al
            password = getattr(obj, '_generated_password', None)
            email = getattr(obj, '_generated_email', None) or obj.email
            student_number = getattr(obj, '_generated_student_number', None) or obj.student_number
            
            # Kullanıcıyı kaydet
            super().save_model(request, obj, form, change)
            
            # Başarı mesajı ile e-posta, öğrenci numarası ve şifreyi göster
            if password:
                messages.success(
                    request,
                    f'Kullanıcı başarıyla oluşturuldu!<br><br><strong>Öğrenci Numarası:</strong> {student_number}<br><strong>E-posta:</strong> {email}<br><strong>Şifre:</strong> {password}',
                    extra_tags='safe'
                )
        else:
            super().save_model(request, obj, form, change)
    
    class Media:
        js = ('admin/js/user_role_handler.js', 'admin/js/user_preview_credentials.js',)
