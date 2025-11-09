(function($) {
    'use strict';
    
    $(document).ready(function() {
        // Sadece kullanıcı ekleme sayfasında çalışsın
        if (window.location.pathname.includes('/accounts/customuser/add/')) {
            var form = $('#customuser_form, form[action*="customuser/add"]');
            var submitRow = $('.submit-row');
            
            if (form.length && submitRow.length) {
                // Önizle butonu oluştur
                var previewButton = $('<button>')
                    .attr('type', 'button')
                    .addClass('button')
                    .css({
                        'background-color': '#417690',
                        'color': 'white',
                        'padding': '10px 15px',
                        'border': 'none',
                        'border-radius': '4px',
                        'cursor': 'pointer',
                        'margin-right': '10px'
                    })
                    .text('Bilgileri Önizle')
                    .on('click', function(e) {
                        e.preventDefault();
                        previewCredentials();
                    });
                
                // Önizleme sonuçları için bir div oluştur
                var previewDiv = $('<div>')
                    .attr('id', 'preview-credentials')
                    .css({
                        'display': 'none',
                        'margin-top': '20px',
                        'padding': '15px',
                        'background-color': '#f8f9fa',
                        'border': '1px solid #dee2e6',
                        'border-radius': '4px'
                    });
                
                // Butonu submit butonundan önce ekle
                submitRow.prepend(previewButton);
                
                // Önizleme div'ini formdan sonra ekle
                form.after(previewDiv);
                
                // Role ve username değiştiğinde önizlemeyi otomatik güncelle
                $('#id_role, #id_username').on('change keyup', function() {
                    // Önizleme div'i görünürse güncelle
                    if ($('#preview-credentials').is(':visible')) {
                        previewCredentials();
                    }
                });
            }
        }
    });
    
    function previewCredentials() {
        var previewDiv = $('#preview-credentials');
        var button = $('button:contains("Bilgileri Önizle")');
        
        // Form'dan username ve role değerlerini al
        var username = $('#id_username').val() || '';
        var role = $('#id_role').val() || 'student';
        
        // Loading göster
        previewDiv.html('<p>Yükleniyor...</p>').show();
        button.prop('disabled', true).text('Yükleniyor...');
        
        // AJAX isteği - username ve role parametrelerini gönder
        $.ajax({
            url: '/api/auth/preview-credentials/',
            method: 'GET',
            data: {
                'username': username,
                'role': role
            },
            success: function(data) {
                var html = '<h3 style="margin-top: 0; color: #417690;">Oluşturulacak Bilgiler:</h3>';
                
                // Öğrenci numarası sadece öğrenci için göster
                if (data.student_number) {
                    html += '<p><strong>Öğrenci Numarası:</strong> <span style="color: #28a745; font-size: 16px;">' + data.student_number + '</span></p>';
                }
                
                html += '<p><strong>E-posta:</strong> <span style="color: #28a745; font-size: 16px;">' + data.email + '</span></p>' +
                    '<p><strong>Şifre:</strong> <span style="color: #28a745; font-size: 16px;">' + data.password + '</span></p>' +
                    '<p style="margin-top: 15px; color: #6c757d; font-style: italic;">Bu bilgiler kayıt sırasında kullanılacaktır.</p>';
                
                previewDiv.html(html);
                button.prop('disabled', false).text('Bilgileri Önizle');
            },
            error: function(xhr, status, error) {
                previewDiv.html('<p style="color: #dc3545;">Hata: ' + (xhr.responseJSON?.error || 'Bilgiler alınamadı') + '</p>');
                button.prop('disabled', false).text('Bilgileri Önizle');
            }
        });
    }
    
    // Django admin'in jQuery'sini de kontrol et
    if (typeof django !== 'undefined' && django.jQuery) {
        django.jQuery(document).ready(function($) {
            if (window.location.pathname.includes('/accounts/customuser/add/')) {
                var form = $('#customuser_form, form[action*="customuser/add"]');
                var submitRow = $('.submit-row');
                
                if (form.length && submitRow.length && $('#preview-credentials').length === 0) {
                    var previewButton = $('<button>')
                        .attr('type', 'button')
                        .addClass('button')
                        .css({
                            'background-color': '#417690',
                            'color': 'white',
                            'padding': '10px 15px',
                            'border': 'none',
                            'border-radius': '4px',
                            'cursor': 'pointer',
                            'margin-right': '10px'
                        })
                        .text('Bilgileri Önizle')
                        .on('click', function(e) {
                            e.preventDefault();
                            previewCredentials();
                        });
                    
                    var previewDiv = $('<div>')
                        .attr('id', 'preview-credentials')
                        .css({
                            'display': 'none',
                            'margin-top': '20px',
                            'padding': '15px',
                            'background-color': '#f8f9fa',
                            'border': '1px solid #dee2e6',
                            'border-radius': '4px'
                        });
                    
                    submitRow.prepend(previewButton);
                    form.after(previewDiv);
                    
                    // Role ve username değiştiğinde önizlemeyi otomatik güncelle
                    $('#id_role, #id_username').on('change keyup', function() {
                        // Önizleme div'i görünürse güncelle
                        if ($('#preview-credentials').is(':visible')) {
                            previewCredentials();
                        }
                    });
                }
            }
        });
    }
    
    // Global previewCredentials fonksiyonu
    window.previewCredentials = function() {
        var previewDiv = $('#preview-credentials');
        var button = $('button:contains("Bilgileri Önizle")');
        
        // Form'dan username ve role değerlerini al
        var username = $('#id_username').val() || '';
        var role = $('#id_role').val() || 'student';
        
        previewDiv.html('<p>Yükleniyor...</p>').show();
        button.prop('disabled', true).text('Yükleniyor...');
        
        var $ = django.jQuery || jQuery;
        $.ajax({
            url: '/api/auth/preview-credentials/',
            method: 'GET',
            data: {
                'username': username,
                'role': role
            },
            success: function(data) {
                var html = '<h3 style="margin-top: 0; color: #417690;">Oluşturulacak Bilgiler:</h3>';
                
                // Öğrenci numarası sadece öğrenci için göster
                if (data.student_number) {
                    html += '<p><strong>Öğrenci Numarası:</strong> <span style="color: #28a745; font-size: 16px;">' + data.student_number + '</span></p>';
                }
                
                html += '<p><strong>E-posta:</strong> <span style="color: #28a745; font-size: 16px;">' + data.email + '</span></p>' +
                    '<p><strong>Şifre:</strong> <span style="color: #28a745; font-size: 16px;">' + data.password + '</span></p>' +
                    '<p style="margin-top: 15px; color: #6c757d; font-style: italic;">Bu bilgiler kayıt sırasında kullanılacaktır.</p>';
                
                previewDiv.html(html);
                button.prop('disabled', false).text('Bilgileri Önizle');
            },
            error: function(xhr, status, error) {
                previewDiv.html('<p style="color: #dc3545;">Hata: ' + (xhr.responseJSON?.error || 'Bilgiler alınamadı') + '</p>');
                button.prop('disabled', false).text('Bilgileri Önizle');
            }
        });
    };
    
})(django.jQuery || jQuery);

