from django.contrib import admin
from django import forms
from django.shortcuts import redirect
from django.contrib import messages
from django.http import HttpResponseRedirect
from django.urls import reverse
from django.utils.safestring import mark_safe
from django.db.models import Q
from django.db import IntegrityError
from .models import Department, Course, CourseAssignment, StudentEnrollment


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ['name', 'code']
    search_fields = ['name', 'code']


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ['code', 'name', 'credit', 'get_departments']
    list_filter = ['departments']
    search_fields = ['code', 'name']
    filter_horizontal = ['departments']  # Çoklu seçim için daha iyi arayüz
    
    def get_departments(self, obj):
        return ", ".join([dept.name for dept in obj.departments.all()])
    get_departments.short_description = 'Bölümler'


class CourseAssignmentForm(forms.ModelForm):
    """Özel form - birden fazla ders seçimi için"""
    courses = forms.ModelMultipleChoiceField(
        queryset=Course.objects.all(),
        required=False,
        widget=admin.widgets.FilteredSelectMultiple('Dersler', False),
        label='Dersler',
        help_text='Birden fazla ders seçebilirsiniz. Seçilen dersler sağ tarafta görünecektir.'
    )
    
    class Meta:
        model = CourseAssignment
        fields = ['instructor', 'semester']
    
    def clean_semester(self):
        """Dönem seçimini zorunlu yap"""
        semester = self.cleaned_data.get('semester')
        if not semester:
            raise forms.ValidationError('Dönem seçimi zorunludur. Lütfen Güz Dönemi veya Bahar Dönemi seçiniz.')
        return semester
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Dönem seçimini zorunlu yap
        self.fields['semester'].required = True
        # Eğer mevcut bir kayıt düzenleniyorsa, course'u courses listesine ekle
        if self.instance and self.instance.pk and self.instance.course:
            self.fields['courses'].initial = [self.instance.course]
    
    def clean(self):
        """Form temizleme - minimum 2 ders kontrolü ve ders çakışma kontrolü"""
        cleaned_data = super().clean()
        instructor = cleaned_data.get('instructor')
        semester = cleaned_data.get('semester')
        courses = cleaned_data.get('courses', [])
        
        # Eğer instructor + semester varsa (yeni kayıt veya mevcut kayıt düzenleniyor)
        if instructor and semester:
            # Mevcut kaydın dersini al (eğer varsa)
            existing_course = None
            if self.instance and self.instance.pk:
                existing_course = self.instance.course
            
            # Yeni eklenen dersleri bul (mevcut kaydın dersi hariç)
            new_courses = [c for c in courses if c != existing_course] if existing_course else courses
            
            # ÖNCE: Yeni eklenen derslerin başka öğretim üyelerine atanıp atanmadığını kontrol et
            # Aynı dönemde, bir ders sadece bir öğretim üyesine atanabilir
            if new_courses:
                conflicting_assignments = CourseAssignment.objects.filter(
                    course__in=new_courses,
                    semester=semester
                ).exclude(instructor=instructor).select_related('instructor', 'course')
                
                if conflicting_assignments.exists():
                    conflict_messages = []
                    for assignment in conflicting_assignments:
                        conflict_messages.append(
                            f'"{assignment.course}" dersi "{assignment.instructor.username}" öğretim üyesine atanmış.'
                        )
                    
                    raise forms.ValidationError(
                        f'Seçilen derslerden bazıları bu dönemde başka öğretim üyelerine atanmış:\n' +
                        '\n'.join(conflict_messages) +
                        '\n\nBir ders aynı dönemde sadece bir öğretim üyesine atanabilir.'
                    )
        
        # Eğer yeni kayıt ekleniyorsa ve instructor + semester varsa
        if not self.instance.pk and instructor and semester:
            # Öğretim üyesinin bu dönemdeki mevcut ders sayısını kontrol et
            existing_assignments = CourseAssignment.objects.filter(
                instructor=instructor,
                semester=semester
            ).count()
            
            # Seçilen derslerden kaç tanesi zaten atanmış?
            existing_courses = CourseAssignment.objects.filter(
                instructor=instructor,
                semester=semester,
                course__in=courses
            ).values_list('course_id', flat=True)
            
            # Yeni eklenen dersler (daha önce atanmamış olanlar)
            new_courses = [c for c in courses if c.id not in existing_courses]
            new_courses_count = len(new_courses)
            
            # Toplam ders sayısı (mevcut + yeni eklenen - duplicate olanlar)
            total_after = existing_assignments - len(existing_courses) + len(courses)
            
            # Eğer öğretim üyesinin zaten 2 veya daha fazla dersi varsa,
            # yeni dersleri tek tek ekleyebilir (uyarı verme)
            if existing_assignments >= 2:
                # Minimum 2 ders şartı zaten karşılanmış, yeni ders eklenebilir
                # Sadece en az 1 ders seçilmiş olmalı
                if len(courses) == 0:
                    raise forms.ValidationError(
                        'En az bir ders seçmelisiniz.'
                    )
            else:
                # Öğretim üyesinin 2'den az dersi var, minimum 2 ders şartını kontrol et
                if total_after < 2:
                    needed = 2 - total_after
                    raise forms.ValidationError(
                        f'Bu öğretim üyesinin "{semester}" döneminde şu anda {existing_assignments} dersi var. '
                        f'Yeni eklenen derslerle birlikte toplam {total_after} ders olacak. '
                        f'Minimum 2 ders gereklidir. Lütfen en az {needed} daha ders seçin.'
                    )
        
        return cleaned_data
    
    class Media:
        css = {
            'all': ('admin/css/widgets.css',)
        }
        js = ('admin/js/core.js', 'admin/js/SelectBox.js', 'admin/js/SelectFilter2.js')


@admin.register(CourseAssignment)
class CourseAssignmentAdmin(admin.ModelAdmin):
    form = CourseAssignmentForm
    list_display = ['instructor', 'course', 'semester']
    list_filter = ['semester', 'course', 'instructor']
    search_fields = ['instructor__username', 'course__code']
    
    def get_form(self, request, obj=None, **kwargs):
        """Form'u özelleştir"""
        form = super().get_form(request, obj, **kwargs)
        # Eğer yeni kayıt ekleniyorsa, courses field'ını göster
        if obj is None:
            # Yeni kayıt - courses field'ını göster
            form.base_fields['courses'].required = True
        else:
            # Mevcut kayıt düzenleniyor - courses field'ını göster ama opsiyonel yap
            form.base_fields['courses'].required = False
        return form
    
    def save_model(self, request, obj, form, change):
        """Model kaydedilirken özel işlemler"""
        courses = form.cleaned_data.get('courses', [])
        
        if not change:  # Yeni kayıt
            if not courses:
                messages.error(request, 'En az bir ders seçmelisiniz.')
                # Hata durumunda geçici course atayıp kaydedelim, sonra silelim
                if Course.objects.exists():
                    obj.course = Course.objects.first()
                    super().save_model(request, obj, form, change)
                    obj.delete()
                return
            
            # ÖNCE: Seçilen derslerin başka öğretim üyelerine atanıp atanmadığını kontrol et
            conflicting_assignments = CourseAssignment.objects.filter(
                course__in=courses,
                semester=obj.semester
            ).exclude(instructor=obj.instructor).select_related('instructor', 'course')
            
            if conflicting_assignments.exists():
                conflict_messages = []
                for assignment in conflicting_assignments:
                    conflict_messages.append(
                        f'"{assignment.course}" dersi "{assignment.instructor.username}" öğretim üyesine atanmış.'
                    )
                
                messages.error(
                    request,
                    'Seçilen derslerden bazıları bu dönemde başka öğretim üyelerine atanmış:\n' +
                    '\n'.join(conflict_messages) +
                    '\n\nBir ders aynı dönemde sadece bir öğretim üyesine atanabilir.'
                )
                # Hata durumunda geçici course atayıp kaydedelim, sonra silelim
                if Course.objects.exists():
                    obj.course = Course.objects.first()
                    super().save_model(request, obj, form, change)
                    obj.delete()
                return
            
            # Öğretim üyesinin mevcut ders sayısını kontrol et
            existing_assignments = CourseAssignment.objects.filter(
                instructor=obj.instructor,
                semester=obj.semester
            ).count()
            
            # Eğer öğretim üyesinin zaten 2 veya daha fazla dersi varsa,
            # tek ders ekleyebilir (uyarı verme)
            # Eğer 2'den az dersi varsa, minimum 2 ders kontrolü yap
            if existing_assignments < 2:
                # Seçilen derslerden kaç tanesi zaten atanmış?
                existing_courses = CourseAssignment.objects.filter(
                    instructor=obj.instructor,
                    semester=obj.semester,
                    course__in=courses
                ).values_list('course_id', flat=True)
                
                # Toplam ders sayısı (mevcut + yeni eklenen - duplicate olanlar)
                total_after = existing_assignments - len(existing_courses) + len(courses)
                
                if total_after < 2:
                    messages.error(
                        request, 
                        f'Bu öğretim üyesinin "{obj.semester}" döneminde şu anda {existing_assignments} dersi var. '
                        f'Yeni eklenen derslerle birlikte toplam {total_after} ders olacak. '
                        f'Minimum 2 ders gereklidir. Lütfen daha fazla ders seçin.'
                    )
                    if Course.objects.exists():
                        obj.course = Course.objects.first()
                        super().save_model(request, obj, form, change)
                        obj.delete()
                    return
            
            # Önce tüm course'lar için atama oluştur (geçici kayıt oluşturmadan önce)
            created_count = 0
            skipped_count = 0
            first_course_created = None  # İlk course'un created değerini sakla
            
            for course in courses:
                assignment, created = CourseAssignment.objects.get_or_create(
                    instructor=obj.instructor,
                    course=course,
                    semester=obj.semester  # Artık zorunlu, boş olamaz
                )
                if created:
                    created_count += 1
                else:
                    skipped_count += 1
                
                # İlk course'un created değerini sakla
                if course == courses[0]:
                    first_course_created = created
            
            # Toplam ders sayısını kontrol et (sadece 2'den azsa uyarı ver)
            # Eğer öğretim üyesinin zaten 2 veya daha fazla dersi varsa, uyarı verme
            total_assignments = CourseAssignment.objects.filter(
                instructor=obj.instructor,
                semester=obj.semester
            ).count()
            
            # Sadece toplam ders sayısı 2'den azsa uyarı ver
            # (Bu durum zaten clean ve save_model başında kontrol edildi, ama yine de bilgilendirme için)
            if total_assignments < 2:
                messages.warning(
                    request, 
                    f'UYARI: Bu öğretim üyesinin "{obj.semester}" döneminde toplam {total_assignments} dersi var. '
                    f'Minimum 2 ders gereklidir. Lütfen daha fazla ders atayın.'
                )
            
            # Geçici kayıt oluşturma: Sadece ilk course yeni oluşturulduysa (created=True) geçici kayıt oluştur
            # Eğer ilk course zaten varsa (created=False), geçici kayıt oluşturmayalım (unique constraint hatası)
            # Ama en güvenli yol: Hiç geçici kayıt oluşturmayalım, çünkü zaten her course için kayıt oluşturduk
            # Django admin'in beklentisini karşılamak için obj'yi hazırlayalım ama kaydetmeyelim
            obj.course = courses[0]
            # obj'yi kaydetmeden geçelim, response_post_save_add'de kontrol edeceğiz
            
            if created_count > 0:
                if skipped_count > 0:
                    messages.success(request, f'{created_count} yeni ders ataması oluşturuldu. {skipped_count} ders zaten atanmıştı.')
                else:
                    messages.success(request, f'{created_count} ders ataması başarıyla oluşturuldu.')
            else:
                messages.info(request, f'Seçilen {len(courses)} ders zaten atanmış.')
            
        else:  # Mevcut kayıt düzenleniyor
            # Mevcut kaydın course'unu al
            existing_course = obj.course if hasattr(obj, 'course') and obj.course else None
            
            # Eğer yeni dersler seçilmişse, başka öğretim üyelerine atanıp atanmadığını kontrol et
            if courses:
                # Mevcut kaydın dersi hariç, yeni eklenen dersleri bul
                new_courses = [c for c in courses if c != existing_course]
                
                if new_courses:
                    # Yeni eklenen derslerin başka öğretim üyelerine atanıp atanmadığını kontrol et
                    conflicting_assignments = CourseAssignment.objects.filter(
                        course__in=new_courses,
                        semester=obj.semester or ''
                    ).exclude(instructor=obj.instructor).select_related('instructor', 'course')
                    
                    if conflicting_assignments.exists():
                        conflict_messages = []
                        for assignment in conflicting_assignments:
                            conflict_messages.append(
                                f'"{assignment.course}" dersi "{assignment.instructor.username}" öğretim üyesine atanmış.'
                            )
                        
                        messages.error(
                            request,
                            'Eklenmek istenen derslerden bazıları bu dönemde başka öğretim üyelerine atanmış:\n' +
                            '\n'.join(conflict_messages) +
                            '\n\nBir ders aynı dönemde sadece bir öğretim üyesine atanabilir.'
                        )
                        return  # Kaydetme işlemini durdur
            
            # Eğer course yoksa ve courses seçilmişse, ilk course'u ata
            if not obj.course and courses:
                obj.course = courses[0]
            
            super().save_model(request, obj, form, change)
            
            # Eğer yeni dersler seçilmişse, onlar için de atama oluştur
            if courses:
                created_count = 0
                for course in courses:
                    if course != existing_course:
                        assignment, created = CourseAssignment.objects.get_or_create(
                            instructor=obj.instructor,
                            course=course,
                            semester=obj.semester or ''
                        )
                        if created:
                            created_count += 1
                
                if created_count > 0:
                    messages.success(request, f'Ek olarak {created_count} ders ataması oluşturuldu.')
    
    def response_post_save_add(self, request, obj):
        """Yeni kayıt eklendikten sonra yönlendirme"""
        # Eğer birden fazla course seçildiyse ve geçici kayıt silindiyse,
        # list sayfasına yönlendir
        if not obj.pk:  # Eğer obj silindiyse (birden fazla course durumunda)
            changelist_url = reverse('admin:courses_courseassignment_changelist')
            return HttpResponseRedirect(changelist_url)
        return super().response_post_save_add(request, obj)


class StudentEnrollmentForm(forms.ModelForm):
    """Öğrenci kayıt formu - bölüm seçimi ve dinamik ders filtreleme"""
    department = forms.ModelChoiceField(
        queryset=Department.objects.all(),
        required=False,
        label='Bölüm',
        help_text='Öğrenci seçildiğinde otomatik olarak doldurulur. (Değiştirilemez)',
        empty_label='Öğrenci seçiniz...',
        disabled=True,  # Field'ı değiştirilemez yap
        widget=forms.Select(attrs={'readonly': 'readonly'})
    )
    student_number = forms.CharField(
        required=False,
        label='Öğrenci Numarası',
        help_text='Öğrenci seçildiğinde otomatik olarak doldurulur. (Değiştirilemez)',
        disabled=True,  # Field'ı değiştirilemez yap
        widget=forms.TextInput(attrs={'readonly': 'readonly'})
    )
    courses = forms.ModelMultipleChoiceField(
        queryset=Course.objects.all(),
        required=False,
        widget=admin.widgets.FilteredSelectMultiple('Dersler', False),
        label='Dersler',
        help_text='Birden fazla ders seçebilirsiniz. Seçilen dersler sağ tarafta görünecektir.'
    )
    semester = forms.ChoiceField(
        choices=StudentEnrollment.SEMESTER_CHOICES,
        required=True,
        label='Dönem',
        help_text='Dönem seçimi zorunludur. Lütfen Güz Dönemi veya Bahar Dönemi seçiniz.',
        widget=forms.Select(attrs={'required': 'required'})
    )
    
    class Meta:
        model = StudentEnrollment
        fields = ['student', 'department', 'student_number', 'semester']
    
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Dönem seçimini zorunlu yap
        self.fields['semester'].required = True
        # Bölüm seçildiyse, sadece o bölüme ait dersleri göster
        if 'department' in self.data:
            try:
                department_id = int(self.data.get('department'))
                if department_id:
                    department = Department.objects.get(pk=department_id)
                    self.fields['courses'].queryset = Course.objects.filter(departments=department)
                else:
                    self.fields['courses'].queryset = Course.objects.all()
            except (ValueError, TypeError, Department.DoesNotExist):
                self.fields['courses'].queryset = Course.objects.all()
        elif self.instance and self.instance.pk and self.instance.course:
            # Mevcut kayıt düzenleniyorsa, course'un bölümlerini göster
            course = self.instance.course
            if course.departments.exists():
                # İlk bölümü varsayılan olarak seç
                self.fields['department'].initial = course.departments.first()
                self.fields['courses'].queryset = Course.objects.filter(departments=course.departments.first())
                # Mevcut course'u courses listesine ekle
                self.fields['courses'].initial = [course]
            else:
                self.fields['courses'].queryset = Course.objects.all()
                self.fields['courses'].initial = [course]
        else:
            # Yeni kayıt - tüm dersleri göster
            self.fields['courses'].queryset = Course.objects.all()
    
    def clean_semester(self):
        """Dönem seçimini zorunlu yap"""
        semester = self.cleaned_data.get('semester')
        if not semester:
            raise forms.ValidationError('Dönem seçimi zorunludur. Lütfen Güz Dönemi veya Bahar Dönemi seçiniz.')
        return semester
    
    def clean(self):
        """Form temizleme - minimum 2 ders, her akademisyenden en az 1 ders ve duplicate kontrolü"""
        cleaned_data = super().clean()
        
        # Duplicate kontrolü - form seviyesinde yapılıyor
        student = cleaned_data.get('student')
        semester = cleaned_data.get('semester')
        courses = cleaned_data.get('courses', [])
        
        # Eğer yeni kayıt ekleniyorsa (instance.pk yoksa), kontrolleri yap
        if not self.instance.pk and student and semester and courses:
            # 1. Duplicate kontrolü
            duplicate_courses = []
            for course in courses:
                existing_enrollment = StudentEnrollment.objects.filter(
                    student=student,
                    course=course,
                    semester=semester
                ).first()
                
                if existing_enrollment:
                    duplicate_courses.append(course)
            
            # Eğer duplicate dersler varsa, hata ver
            if duplicate_courses:
                course_names = ', '.join([str(course) for course in duplicate_courses])
                if len(duplicate_courses) == len(courses):
                    # Tüm dersler duplicate
                    raise forms.ValidationError(
                        f'Bu öğrenci için seçilen tüm dersler zaten kayıtlı: {course_names}. Lütfen farklı dersler seçin.'
                    )
                else:
                    # Bazı dersler duplicate
                    raise forms.ValidationError(
                        f'Bu öğrenci için şu dersler zaten kayıtlı: {course_names}. Lütfen bu dersleri seçimden çıkarın.'
                    )
            
            # 2. Bu öğrencinin bu dönemdeki mevcut ders sayısını kontrol et
            existing_enrollments = StudentEnrollment.objects.filter(
                student=student,
                semester=semester
            ).count()
            
            # Seçilen derslerden kaç tanesi zaten kayıtlı?
            existing_courses = StudentEnrollment.objects.filter(
                student=student,
                semester=semester,
                course__in=courses
            ).values_list('course_id', flat=True)
            
            new_courses_count = len([c for c in courses if c.id not in existing_courses])
            total_after = existing_enrollments - len(existing_courses) + len(courses)
            
            # Eğer öğrencinin zaten 2 veya daha fazla dersi varsa,
            # yeni eklemede en az 1 ders seçmesi yeterli
            if existing_enrollments >= 2:
                # Minimum 1 ders seçilmiş olmalı
                if len(courses) == 0:
                    raise forms.ValidationError(
                        'En az bir ders seçmelisiniz.'
                    )
            else:
                # Öğrencinin 2'den az dersi var, minimum 2 ders şartını kontrol et
                if len(courses) < 2:
                    raise forms.ValidationError(
                        f'Her öğrenciye minimum 2 ders atanmalıdır. Şu anda {len(courses)} ders seçtiniz.'
                    )
                
                # Toplam ders sayısının 2'ye ulaşması gerekiyor
                if total_after < 2:
                    needed = 2 - total_after + new_courses_count
                    raise forms.ValidationError(
                        f'Bu öğrencinin "{semester}" döneminde toplam {total_after} dersi olacak. '
                        f'Minimum 2 ders gereklidir. Lütfen en az {needed} daha ders seçin.'
                    )
            
            # 4. Her akademisyenden en az 1 ders kontrolü
            # Önce tüm öğretim üyelerini bul
            all_instructors = CourseAssignment.objects.filter(
                semester=semester
            ).values_list('instructor_id', flat=True).distinct()
            
            # Öğrencinin mevcut kayıtlarının derslerini bul
            existing_enrollment_courses = StudentEnrollment.objects.filter(
                student=student,
                semester=semester
            ).exclude(course__in=courses).values_list('course_id', flat=True)
            
            # Mevcut kayıtlardaki derslerin öğretim üyelerini bul
            existing_instructors = set()
            if existing_enrollment_courses:
                existing_instructors = set(
                    CourseAssignment.objects.filter(
                        course_id__in=existing_enrollment_courses,
                        semester=semester
                    ).values_list('instructor_id', flat=True)
                )
            
            # Seçilen derslerin öğretim üyelerini bul
            selected_instructors = set()
            if courses:
                selected_instructors = set(
                    CourseAssignment.objects.filter(
                        course__in=courses,
                        semester=semester
                    ).values_list('instructor_id', flat=True)
                )
            
            # Tüm öğretim üyeleri
            all_instructors_set = set(all_instructors)
            
            # Eksik öğretim üyelerini bul
            missing_instructors = []
            for instructor_id in all_instructors_set:
                # Bu öğretim üyesinden öğrencinin dersi var mı?
                instructor_courses = CourseAssignment.objects.filter(
                    instructor_id=instructor_id,
                    semester=semester
                ).values_list('course_id', flat=True)
                
                # Öğrencinin bu öğretim üyesinin derslerinden hangilerine kayıtlı?
                student_courses = StudentEnrollment.objects.filter(
                    student=student,
                    semester=semester,
                    course_id__in=instructor_courses
                ).values_list('course_id', flat=True)
                
                # Seçilen dersler dahil mi kontrol et
                selected_course_ids = [c.id for c in courses]
                has_course = bool(set(instructor_courses).intersection(
                    set(student_courses).union(set(selected_course_ids))
                ))
                
                if not has_course:
                    from accounts.models import CustomUser
                    try:
                        instructor = CustomUser.objects.get(id=instructor_id)
                        missing_instructors.append(instructor.username)
                    except CustomUser.DoesNotExist:
                        pass
            
            if missing_instructors:
                raise forms.ValidationError(
                    f'Her öğrenci her akademisyenden en az 1 ders almalıdır. '
                    f'Şu akademisyenlerden ders eksik: {", ".join(missing_instructors)}. '
                    f'Lütfen bu akademisyenlerin derslerinden en az birini seçin.'
                )
        
        # department field'ı disabled olduğu için cleaned_data'da olmayabilir
        # Eğer varsa, initial değerini kullan
        if 'department' not in cleaned_data and self.initial.get('department'):
            cleaned_data['department'] = self.initial['department']
        # department field'ı sadece filtreleme için kullanılıyor, kaydedilmeyecek
        if 'department' in cleaned_data:
            del cleaned_data['department']
        # student_number field'ı da sadece gösterim için, kaydedilmeyecek
        if 'student_number' in cleaned_data:
            del cleaned_data['student_number']
        # courses field'ı da model'de yok, kaydedilmeyecek
        if 'courses' in cleaned_data:
            del cleaned_data['courses']
        return cleaned_data
    
    class Media:
        css = {
            'all': ('admin/css/widgets.css',)
        }
        js = ('admin/js/core.js', 'admin/js/SelectBox.js', 'admin/js/SelectFilter2.js', 'admin/js/student_enrollment_filter.js')


@admin.register(StudentEnrollment)
class StudentEnrollmentAdmin(admin.ModelAdmin):
    form = StudentEnrollmentForm
    list_display = ['student', 'course', 'semester', 'enrollment_date']
    list_filter = ['semester', 'course']
    search_fields = ['student__username', 'course__code']
    
    fieldsets = (
        (None, {
            'fields': ('student', 'department', 'student_number', 'courses', 'semester')
        }),
    )
    
    def get_form(self, request, obj=None, **kwargs):
        """Form'u özelleştir"""
        form = super().get_form(request, obj, **kwargs)
        # Eğer yeni kayıt ekleniyorsa, courses field'ını zorunlu yap
        if obj is None:
            form.base_fields['courses'].required = True
        else:
            form.base_fields['courses'].required = False
        return form
    
    def save_model(self, request, obj, form, change):
        """Model kaydedilirken özel işlemler"""
        # courses field'ı clean metodunda silindiği için, POST'tan direkt al
        courses = request.POST.getlist('courses', [])
        # String ID'leri integer'a çevir ve Course objelerine çevir
        if courses:
            course_ids = [int(c) for c in courses if c.isdigit()]
            courses = list(Course.objects.filter(id__in=course_ids))
        else:
            courses = []
        
        if not change:  # Yeni kayıt
            if not courses:
                messages.error(request, 'En az bir ders seçmelisiniz.')
                # Hata durumunda geçici course atayıp kaydedelim, sonra silelim
                if Course.objects.exists():
                    obj.course = Course.objects.first()
                    super().save_model(request, obj, form, change)
                    obj.delete()
                return
            
            # Öğrencinin bu dönemdeki mevcut ders sayısını kontrol et
            existing_enrollments = StudentEnrollment.objects.filter(
                student=obj.student,
                semester=obj.semester
            ).count()
            
            # Eğer öğrencinin zaten 2 veya daha fazla dersi varsa,
            # yeni eklemede en az 1 ders seçmesi yeterli
            if existing_enrollments >= 2:
                # Minimum 1 ders seçilmiş olmalı (zaten yukarıda kontrol edildi)
                pass
            else:
                # Öğrencinin 2'den az dersi var, minimum 2 ders şartını kontrol et
                if len(courses) < 2:
                    messages.error(request, 'Her öğrenciye minimum 2 ders atanmalıdır.')
                    if Course.objects.exists():
                        obj.course = Course.objects.first()
                        super().save_model(request, obj, form, change)
                        obj.delete()
                    return
            
            # Önce tüm seçilen dersler için duplicate kontrolü yap
            duplicate_courses = []
            new_courses = []
            for course in courses:
                # Semester kontrolü: None ve boş string'i aynı kabul et
                semester_value = obj.semester if obj.semester else None
                
                # Eğer semester None veya boş string ise, hem None hem de '' ile kontrol et
                if semester_value:
                    existing_enrollment = StudentEnrollment.objects.filter(
                        student=obj.student,
                        course=course,
                        semester=semester_value
                    ).first()
                else:
                    # Semester None veya boş string ise, hem None hem de '' ile kontrol et
                    existing_enrollment = StudentEnrollment.objects.filter(
                        student=obj.student,
                        course=course
                    ).filter(
                        Q(semester__isnull=True) | Q(semester='')
                    ).first()
                
                if existing_enrollment:
                    duplicate_courses.append(course)
                else:
                    new_courses.append(course)
            
            # Eğer hiç yeni ders yoksa (hepsi duplicate), hata ver ve durdur
            if not new_courses:
                course_names = ', '.join([str(course) for course in duplicate_courses])
                messages.error(request, f'Bu öğrenci için seçilen tüm dersler zaten kayıtlı: {course_names}. Lütfen farklı dersler seçin.')
                # Hata durumunda geçici course atayıp kaydedelim, sonra silelim
                if Course.objects.exists():
                    obj.course = Course.objects.first()
                    super().save_model(request, obj, form, change)
                    obj.delete()
                return
            
            # Duplicate dersler için uyarı gösterilmiyor (response_add'de gösterilecek)
            
            # İlk yeni course için obj'yi direkt kaydet (Django admin'in beklediği şekilde)
            first_new_course = new_courses[0]
            obj.course = first_new_course
            
            # Yeni kayıt oluştur - IntegrityError'ı yakala
            try:
                super().save_model(request, obj, form, change)
            except IntegrityError as e:
                # Eğer duplicate key hatası varsa, kullanıcı dostu hata mesajı göster
                if 'unique constraint' in str(e).lower() or 'duplicate key' in str(e).lower():
                    messages.error(
                        request, 
                        f'Bu öğrenci için "{first_new_course}" dersi "{obj.semester}" döneminde zaten kayıtlı. '
                        'Lütfen farklı bir ders veya dönem seçin.'
                    )
                    # Hata durumunda geçici course atayıp kaydedelim, sonra silelim
                    if Course.objects.exists():
                        obj.course = Course.objects.first()
                        try:
                            super().save_model(request, obj, form, change)
                            obj.delete()
                        except:
                            pass
                    return
                else:
                    # Diğer IntegrityError'lar için orijinal hatayı fırlat
                    raise
            
            # obj artık kaydedildi, list view'da görünecek
            # obj'nin pk'si olmalı
            if not obj.pk:
                # Eğer obj.pk yoksa, bir hata var demektir
                messages.error(request, 'Kayıt oluşturulurken bir hata oluştu.')
                return
            
            # Toplam ders sayısını kontrol et
            total_enrollments = StudentEnrollment.objects.filter(
                student=obj.student,
                semester=obj.semester
            ).count()
            
            if total_enrollments < 2:
                messages.warning(
                    request, 
                    f'UYARI: Bu öğrencinin "{obj.semester}" döneminde toplam {total_enrollments} dersi var. '
                    f'Minimum 2 ders gereklidir. Lütfen daha fazla ders ekleyin.'
                )
            
            # Yeni kaydedilen dersleri session'a kaydet (response_add'de kullanmak için)
            # Sadece yeni derslerin ID'lerini kaydet
            if not hasattr(request.session, 'newly_created_enrollments'):
                request.session['newly_created_enrollments'] = []
            request.session['newly_created_enrollments'].append({
                'student_id': obj.student.id,
                'course_id': first_new_course.id,
                'semester': obj.semester or None,
                'enrollment_id': obj.pk
            })
            request.session.modified = True
            
            # Eğer tek ders seçildiyse, başarı mesajı göster
            if len(new_courses) == 1:
                messages.success(request, f'✅ {new_courses[0]} dersi başarıyla kaydedildi.')
        else:  # Mevcut kayıt düzenleniyor
            # Mevcut kaydın course'unu al
            existing_course = obj.course if hasattr(obj, 'course') and obj.course else None
            
            # Eğer course yoksa ve courses seçilmişse, ilk course'u ata
            if not obj.course and courses:
                obj.course = courses[0]
            
            # Seçilen derslerin zaten kayıtlı olup olmadığını kontrol et
            if courses and obj.student and obj.semester:
                duplicate_courses = []
                new_courses = []
                for course in courses:
                    # Mevcut kaydın course'u değilse kontrol et
                    if course != existing_course:
                        # Semester kontrolü: None ve boş string'i aynı kabul et
                        semester_value = obj.semester if obj.semester else None
                        
                        # Eğer semester None veya boş string ise, hem None hem de '' ile kontrol et
                        if semester_value:
                            existing_enrollment = StudentEnrollment.objects.filter(
                                student=obj.student,
                                course=course,
                                semester=semester_value
                            ).exclude(pk=obj.pk).first()
                        else:
                            # Semester None veya boş string ise, hem None hem de '' ile kontrol et
                            existing_enrollment = StudentEnrollment.objects.filter(
                                student=obj.student,
                                course=course
                            ).filter(
                                Q(semester__isnull=True) | Q(semester='')
                            ).exclude(pk=obj.pk).first()
                        
                        if existing_enrollment:
                            duplicate_courses.append(course)
                        else:
                            new_courses.append(course)
                
                # Duplicate dersler varsa kırmızı çarpı ile uyarı göster
                if duplicate_courses:
                    duplicate_html = '<div style="margin-top: 10px;">'
                    duplicate_html += '<strong style="color: #d32f2f;">❌ Daha önceden seçilmiş dersler:</strong><ul style="margin: 5px 0; padding-left: 20px;">'
                    for course in duplicate_courses:
                        duplicate_html += f'<li style="color: #d32f2f;">❌ {course}</li>'
                    duplicate_html += '</ul></div>'
                    messages.warning(request, mark_safe(duplicate_html))
            
            super().save_model(request, obj, form, change)
            
            # Eğer yeni dersler seçilmişse, onlar için de kayıt oluştur
            if courses:
                created_count = 0
                skipped_count = 0
                for course in courses:
                    if course != existing_course:
                        enrollment, created = StudentEnrollment.objects.get_or_create(
                            student=obj.student,
                            course=course,
                            semester=obj.semester or ''
                        )
                        if created:
                            created_count += 1
                        else:
                            skipped_count += 1
                
                if created_count > 0:
                    if skipped_count > 0:
                        messages.success(request, f'Ek olarak {created_count} yeni öğrenci kaydı oluşturuldu. {skipped_count} ders zaten kayıtlıydı.')
                    else:
                        messages.success(request, f'Ek olarak {created_count} öğrenci kaydı oluşturuldu.')
    
    def response_add(self, request, obj, post_url_continue=None):
        """Yeni kayıt eklendikten sonra işlemler"""
        # POST'tan courses'u al ve integer'a çevir
        courses = request.POST.getlist('courses', [])
        course_ids = [int(c) for c in courses if c.isdigit()]
        
        # Eğer birden fazla course seçildiyse veya obj.pk yoksa, list view'a yönlendir
        if course_ids and len(course_ids) > 1:
            # Az önce save_model'de kaydedilen yeni kayıtları al (session'dan)
            newly_created_course_ids = []
            newly_created_enrollment_ids = []
            if hasattr(request.session, 'newly_created_enrollments'):
                for item in request.session['newly_created_enrollments']:
                    if item['student_id'] == obj.student.id:
                        newly_created_course_ids.append(item['course_id'])
                        newly_created_enrollment_ids.append(item['enrollment_id'])
                # Session'ı temizle
                del request.session['newly_created_enrollments']
                request.session.modified = True
            
            # obj.course az önce save_model'de kaydedilen ilk yeni ders
            # Bu dersi de newly_created_course_ids listesine ekle (eğer yoksa)
            if obj.course and obj.course.id not in newly_created_course_ids:
                newly_created_course_ids.append(obj.course.id)
            if obj.pk and obj.pk not in newly_created_enrollment_ids:
                newly_created_enrollment_ids.append(obj.pk)
            
            # Tüm seçilen dersler için kontrol et
            # Sadece az önce save_model'de kaydedilmeyen dersleri işle
            created_count = 0
            skipped_courses = []  # Zaten kayıtlı olan dersleri sakla
            
            # Course ID'lerini Course objelerine çevir
            from .models import Course
            # Az önce kaydedilen dersleri hariç tut (obj.course dahil)
            remaining_course_ids = [cid for cid in course_ids if cid not in newly_created_course_ids]
            course_objects = Course.objects.filter(id__in=remaining_course_ids)
            
            for course in course_objects:
                # Yeni ders, kaydet
                enrollment, created = StudentEnrollment.objects.get_or_create(
                    student=obj.student,
                    course=course,
                    semester=obj.semester or None
                )
                if created:
                    created_count += 1
                    # Yeni kaydedilen enrollment ID'sini ekle
                    newly_created_enrollment_ids.append(enrollment.pk)
                else:
                    # get_or_create ile oluşturulamadıysa, kontrol et
                    # Eğer az önce kaydedilen enrollment'lardan biri değilse, gerçekten duplicate demektir
                    if enrollment.pk not in newly_created_enrollment_ids:
                        skipped_courses.append(course)
            
            # Mesajları göster - tüm kaydedilen dersler için (ilk ders + kalan dersler)
            # İlk ders zaten save_model'de kaydedildi (yeni ders olduğu için)
            total_created = created_count + 1  # İlk ders + kalan yeni dersler
            if total_created > 0:
                messages.success(request, f'✅ {total_created} öğrenci kaydı başarıyla oluşturuldu.')
            
            # Eğer duplicate dersler varsa (kalan dersler arasında), uyarı göster
            # Ama sadece gerçekten daha önceden var olan dersler için (az önce kaydedilen değil)
            if skipped_courses:
                duplicate_html = '<div style="margin-top: 10px;">'
                duplicate_html += '<strong style="color: #d32f2f;">❌ Daha önceden seçilmiş dersler:</strong><ul style="margin: 5px 0; padding-left: 20px;">'
                for course in skipped_courses:
                    duplicate_html += f'<li style="color: #d32f2f;">❌ {course}</li>'
                duplicate_html += '</ul></div>'
                messages.warning(request, mark_safe(duplicate_html))
            
            # List sayfasına yönlendir
            changelist_url = reverse('admin:courses_studentenrollment_changelist')
            return HttpResponseRedirect(changelist_url)
        
        # Tek course seçildiyse veya courses listesi boşsa, normal şekilde devam et
        # Ama obj.pk yoksa, list view'a yönlendir
        if not obj.pk:
            changelist_url = reverse('admin:courses_studentenrollment_changelist')
            return HttpResponseRedirect(changelist_url)
        
        return super().response_add(request, obj, post_url_continue)
    
    class Media:
        css = {
            'all': ('admin/css/widgets.css',)
        }
        js = ('admin/js/core.js', 'admin/js/SelectBox.js', 'admin/js/SelectFilter2.js', 'admin/js/student_enrollment_filter.js')
