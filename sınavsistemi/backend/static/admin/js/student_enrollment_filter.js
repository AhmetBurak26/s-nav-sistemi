(function($) {
    'use strict';
    
    function filterCoursesByDepartment() {
        var departmentField = $('#id_department');
        var studentNumberField = $('#id_student_number');
        var studentField = $('#id_student');
        
        if (!departmentField.length) {
            return;
        }
        
        // Öğrenci seçildiğinde bölümü ve öğrenci numarasını otomatik doldur
        if (studentField.length) {
            // Event listener'ın zaten eklenip eklenmediğini kontrol et
            if (!studentField.data('student-listener-initialized')) {
                studentField.data('student-listener-initialized', true);
                
                // Önceki öğrenci ID'sini sakla (closure içinde)
                var previousStudentId = studentField.val();
                
                studentField.on('change', function() {
                    var studentId = $(this).val();
                    console.log('Öğrenci seçildi:', studentId);
                    console.log('Önceki öğrenci:', previousStudentId);
                    
                    // Eğer öğrenci değiştiyse veya öğrenci seçildiyse (önceki boşken), seçilen dersleri temizle
                    if (previousStudentId !== studentId) {
                        console.log('Öğrenci değişti veya seçildi, dersler temizleniyor...');
                        // FilteredSelectMultiple widget için seçili dersleri temizle
                        var coursesTo = $('#id_courses_to');
                        if (coursesTo.length && coursesTo.find('option').length > 0) {
                            // Sağ taraftaki (seçili) dersleri temizle
                            coursesTo.empty();
                            // SelectBox'ı yeniden başlat
                            if (typeof SelectBox !== 'undefined') {
                                SelectBox.init('id_courses_from');
                                SelectBox.init('id_courses_to');
                            }
                            console.log('Dersler temizlendi');
                        }
                    }
                    
                    // Önceki öğrenci ID'sini güncelle
                    previousStudentId = studentId;
                    
                    if (studentId) {
                        // AJAX ile öğrencinin bölüm ve öğrenci numarası bilgisini al
                        $.ajax({
                            url: '/api/auth/user-department/',
                            data: {
                                'user_id': studentId
                            },
                            dataType: 'json',
                            success: function(data) {
                                console.log('Öğrenci bilgisi:', data);
                                
                                // Bölüm field'ını otomatik doldur
                                if (data.department_id) {
                                    // Disabled field'lar için prop kullan
                                    departmentField.prop('disabled', false);
                                    departmentField.val(data.department_id);
                                    departmentField.prop('disabled', true);
                                    console.log('Bölüm otomatik dolduruldu:', data.department_id);
                                    // Bölüm değiştiğinde filtrelemeyi tetikle
                                    // Disabled field'lar change event'i tetiklemez, manuel tetikle
                                    departmentField.prop('disabled', false);
                                    departmentField.trigger('change');
                                    departmentField.prop('disabled', true);
                                } else {
                                    console.log('Öğrencinin bölümü yok');
                                    // Bölüm yoksa field'ı temizle
                                    departmentField.prop('disabled', false);
                                    departmentField.val('');
                                    departmentField.prop('disabled', true);
                                }
                                
                                // Öğrenci numarası field'ını otomatik doldur
                                if (studentNumberField.length) {
                                    if (data.student_number) {
                                        studentNumberField.prop('disabled', false);
                                        studentNumberField.val(data.student_number);
                                        studentNumberField.prop('disabled', true);
                                        console.log('Öğrenci numarası otomatik dolduruldu:', data.student_number);
                                    } else {
                                        studentNumberField.prop('disabled', false);
                                        studentNumberField.val('');
                                        studentNumberField.prop('disabled', true);
                                    }
                                }
                            },
                            error: function(xhr, status, error) {
                                console.error('Öğrenci bilgisi alınamadı:', error);
                                console.error('Response:', xhr.responseText);
                            }
                        });
                    } else {
                        // Öğrenci seçimi temizlendiğinde bölümü ve öğrenci numarasını da temizle
                        departmentField.prop('disabled', false);
                        departmentField.val('');
                        departmentField.prop('disabled', true);
                        departmentField.trigger('change');
                        
                        if (studentNumberField.length) {
                            studentNumberField.prop('disabled', false);
                            studentNumberField.val('');
                            studentNumberField.prop('disabled', true);
                        }
                    }
                });
                
                // Sayfa yüklendiğinde öğrenci zaten seçilmişse bölümü ve öğrenci numarasını doldur
                setTimeout(function() {
                    if (studentField.val()) {
                        console.log('Sayfa yüklendiğinde öğrenci zaten seçilmiş, bilgiler dolduruluyor');
                        studentField.trigger('change');
                    }
                }, 500);
            }
        } else {
            console.log('Öğrenci field bulunamadı');
        }
        
        // FilteredSelectMultiple widget kontrolü
        // FilteredSelectMultiple widget genellikle "from" ve "to" ID'leri ile oluşturulur
        // courses field'ı için: id_courses_from ve id_courses_to
        var coursesFrom = $('#id_courses_from');
        var coursesTo = $('#id_courses_to');
        
        if (coursesFrom.length && coursesTo.length) {
            // FilteredSelectMultiple widget kullanılıyor
            // Widget yüklendikten sonra filtrelemeyi başlat
            setTimeout(function() {
                filterFilteredSelectMultiple(departmentField, coursesFrom, coursesTo);
            }, 200);
            return;
        }
        
        // Normal select field için (id_course veya id_courses)
        var courseField = $('#id_course');
        var coursesField = $('#id_courses');
        var targetField = courseField.length ? courseField : coursesField;
        
        if (!targetField.length) {
            return;
        }
        
        var allCourseOptions = targetField.find('option').clone();
        
        function updateCourseOptions() {
            var departmentId = departmentField.val();
            var currentValue = targetField.val();
            
            if (departmentId) {
                // AJAX ile bölüme ait course ID'lerini getir
                $.ajax({
                    url: '/api/courses/courses-by-department/',
                    data: {
                        'department_id': departmentId
                    },
                    dataType: 'json',
                    success: function(data) {
                        var courseIds = [];
                        
                        if (Array.isArray(data)) {
                            $.each(data, function(index, course) {
                                courseIds.push(course.id);
                            });
                        }
                        
                        // Tüm seçenekleri göster
                        targetField.html(allCourseOptions);
                        
                        // Course seçeneklerini filtrele
                        targetField.find('option').each(function() {
                            var option = $(this);
                            var optionValue = option.val();
                            
                            if (optionValue && courseIds.indexOf(parseInt(optionValue)) === -1) {
                                // Bu course seçilen bölüme ait değil, gizle
                                option.hide();
                            } else {
                                // Bu course seçilen bölüme ait veya boş seçenek, göster
                                option.show();
                            }
                        });
                        
                        // Eğer mevcut seçim filtrelenmişse, temizle
                        if (currentValue && courseIds.indexOf(parseInt(currentValue)) === -1) {
                            targetField.val('');
                        }
                    },
                    error: function() {
                        // Hata durumunda tüm dersleri göster
                        targetField.html(allCourseOptions);
                        targetField.find('option').show();
                    }
                });
            } else {
                // Bölüm seçilmediyse, tüm dersleri göster
                targetField.html(allCourseOptions);
                targetField.find('option').show();
            }
        }
        
        function filterFilteredSelectMultiple(deptField, selectFrom, selectTo) {
            // FilteredSelectMultiple widget için özel filtreleme
            // Tüm seçenekleri sakla (başlangıçta - sadece bir kez)
            var allOptions = null;
            
            function getAllOptions() {
                if (!allOptions) {
                    allOptions = selectFrom.find('option').clone();
                }
                return allOptions;
            }
            
            // updateFilteredOptions fonksiyonunu tanımla
            function updateFilteredOptions() {
                var departmentId = deptField.val();
                var options = getAllOptions();
                
                if (departmentId) {
                    $.ajax({
                        url: '/api/courses/courses-by-department/',
                        data: {
                            'department_id': departmentId
                        },
                        dataType: 'json',
                        success: function(data) {
                            var courseIds = [];
                            
                            if (Array.isArray(data)) {
                                $.each(data, function(index, course) {
                                    courseIds.push(course.id);
                                });
                            }
                            
                            // Mevcut seçili değerleri sakla (sağ taraftaki)
                            var selectedValues = [];
                            selectTo.find('option').each(function() {
                                selectedValues.push($(this).val());
                            });
                            
                            // Tüm seçenekleri yeniden yükle
                            selectFrom.empty();
                            options.each(function() {
                                var option = $(this).clone();
                                var optionValue = option.val();
                                
                                if (!optionValue || courseIds.indexOf(parseInt(optionValue)) !== -1) {
                                    // Bu course seçilen bölüme ait veya boş seçenek, ekle
                                    selectFrom.append(option);
                                }
                                // Diğer course'lar eklenmez (DOM'dan tamamen kaldırılır)
                            });
                            
                            // FilteredSelectMultiple widget'ını yeniden başlat
                            if (typeof SelectBox !== 'undefined') {
                                SelectBox.init('id_courses_from');
                                SelectBox.init('id_courses_to');
                            }
                            
                            // Seçili değerleri koru (eğer hala mevcutlarsa)
                            // Bu kısım SelectBox tarafından otomatik yönetilir
                        },
                        error: function() {
                            // Hata durumunda tüm dersleri göster
                            var options = getAllOptions();
                            selectFrom.empty();
                            options.each(function() {
                                selectFrom.append($(this).clone());
                            });
                            if (typeof SelectBox !== 'undefined') {
                                SelectBox.init('id_courses_from');
                                SelectBox.init('id_courses_to');
                            }
                        }
                    });
                } else {
                    // Bölüm seçilmediyse, tüm dersleri göster
                    var options = getAllOptions();
                    selectFrom.empty();
                    options.each(function() {
                        selectFrom.append($(this).clone());
                    });
                    if (typeof SelectBox !== 'undefined') {
                        SelectBox.init('id_courses_from');
                        SelectBox.init('id_courses_to');
                    }
                }
            }
            
            // Event listener'ın zaten eklenip eklenmediğini kontrol et
            if (deptField.data('filter-initialized')) {
                // Zaten başlatılmış, sadece filtrelemeyi güncelle
                updateFilteredOptions();
                return;
            }
            
            // İlk kez başlatılıyor, event listener ekle
            deptField.data('filter-initialized', true);
            
            // Bölüm değiştiğinde filtrele
            deptField.on('change', function() {
                updateFilteredOptions();
            });
            
            // Sayfa yüklendiğinde de kontrol et
            updateFilteredOptions();
            
            // Widget yüklendikten sonra da kontrol et (gecikmeli)
            setTimeout(function() {
                updateFilteredOptions();
            }, 500);
        }
        
        // Bölüm değiştiğinde dersleri filtrele
        departmentField.on('change', function() {
            updateCourseOptions();
        });
        
        // Sayfa yüklendiğinde de kontrol et
        if (departmentField.val()) {
            updateCourseOptions();
        }
    }
    
    // Sayfa yüklendiğinde çalıştır
    $(document).ready(function() {
        console.log('student_enrollment_filter.js yüklendi');
        filterCoursesByDepartment();
        
        // FilteredSelectMultiple widget yüklendikten sonra da kontrol et
        setTimeout(function() {
            console.log('FilteredSelectMultiple widget kontrol ediliyor...');
            filterCoursesByDepartment();
        }, 1000);
    });
    
    // Django admin'in form değişikliklerini dinle
    if (typeof django !== 'undefined' && django.jQuery) {
        django.jQuery(document).ready(function($) {
            console.log('Django jQuery ile student_enrollment_filter.js yüklendi');
            filterCoursesByDepartment();
            
            // FilteredSelectMultiple widget yüklendikten sonra da kontrol et
            setTimeout(function() {
                filterCoursesByDepartment();
            }, 1000);
        });
    }
})(django.jQuery || jQuery);

