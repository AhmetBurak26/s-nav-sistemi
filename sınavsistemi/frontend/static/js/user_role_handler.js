(function($) {
    'use strict';
    
    function toggleFieldsByRole() {
        var roleField = $('#id_role');
        var departmentRow = $('#id_department').closest('.form-row, .field-box, .form-group, tr');
        var studentNumberRow = $('#id_student_number').closest('.form-row, .field-box, .form-group, tr');
        var classYearRow = $('#id_class_year').closest('.form-row, .field-box, .form-group, tr');
        
        if (roleField.length === 0) {
            return;
        }
        
        var role = roleField.val();
        
        // Tüm alanları başlangıçta gizle
        if (departmentRow.length) {
            departmentRow.hide();
        }
        if (studentNumberRow.length) {
            studentNumberRow.hide();
        }
        if (classYearRow.length) {
            classYearRow.hide();
        }
        
        // Role'e göre alanları göster
        if (role === 'department_head') {
            // Bölüm Başkanı: Sadece Department göster
            if (departmentRow.length) {
                departmentRow.show();
            }
        } else if (role === 'student') {
            // Öğrenci: Student number, Department ve Class year göster
            if (studentNumberRow.length) {
                studentNumberRow.show();
            }
            if (departmentRow.length) {
                departmentRow.show();
            }
            if (classYearRow.length) {
                classYearRow.show();
            }
        }
        // Admin ve Öğretim Üyesi için her ikisi de gizli kalır
    }
    
    // Sayfa yüklendiğinde çalıştır
    $(document).ready(function() {
        toggleFieldsByRole();
        
        // Role değiştiğinde tekrar çalıştır
        $('#id_role').on('change', function() {
            toggleFieldsByRole();
        });
    });
    
    // Django admin'in form değişikliklerini dinle
    if (typeof django !== 'undefined' && django.jQuery) {
        django.jQuery(document).ready(function($) {
            toggleFieldsByRole();
            $('#id_role').on('change', function() {
                toggleFieldsByRole();
            });
        });
    }
})(django.jQuery || jQuery);

