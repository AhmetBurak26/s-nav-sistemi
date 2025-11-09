// API Helper Functions
const API_BASE_URL = '/api';

class API {
    constructor() {
        this.token = localStorage.getItem('token');
    }

    setToken(token) {
        this.token = token;
        if (token) {
            localStorage.setItem('token', token);
        } else {
            localStorage.removeItem('token');
        }
    }

    async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        if (this.token) {
            headers['Authorization'] = `Token ${this.token}`;
        }

        // CSRF token için cookie'den al
        const csrftoken = this.getCookie('csrftoken');
        if (csrftoken) {
            headers['X-CSRFToken'] = csrftoken;
        }

        const config = {
            ...options,
            headers,
            credentials: 'include', // Cookie'leri gönder
        };

        try {
            const response = await fetch(url, config);
            
            // Response'un JSON olup olmadığını kontrol et
            let data;
            const contentType = response.headers.get('content-type');
            
            // 204 No Content veya boş body durumları için
            if (response.status === 204 || response.status === 201) {
                // 204 No Content veya 201 Created (bazen boş body döner)
                data = {};
            } else if (contentType && contentType.includes('application/json')) {
                try {
                    const text = await response.text();
                    // Eğer body boşsa, boş obje döndür
                    if (!text || text.trim() === '') {
                        data = {};
                    } else {
                        data = JSON.parse(text);
                    }
                } catch (e) {
                    console.error('JSON parse error:', e);
                    const text = await response.text();
                    console.error('Response text:', text);
                    // Eğer body boşsa, hata verme
                    if (!text || text.trim() === '') {
                        data = {};
                    } else {
                        throw new Error('Sunucudan geçersiz yanıt alındı.');
                    }
                }
            } else {
                const text = await response.text();
                // Eğer body boşsa, boş obje döndür
                if (!text || text.trim() === '') {
                    data = {};
                } else {
                    console.error('Non-JSON response:', text);
                    throw new Error('Sunucudan beklenmeyen yanıt alındı.');
                }
            }

            if (!response.ok) {
                // Serializer hatalarını düzgün parse et
                let errorMessage = data.detail || data.error || 'Bir hata oluştu';
                
                // Eğer serializer errors varsa, ilk hatayı al
                if (data.email && Array.isArray(data.email)) {
                    errorMessage = data.email[0];
                } else if (data.password && Array.isArray(data.password)) {
                    errorMessage = data.password[0];
                } else if (data.non_field_errors && Array.isArray(data.non_field_errors)) {
                    errorMessage = data.non_field_errors[0];
                } else if (typeof data === 'object' && !data.detail && !data.error) {
                    // Tüm hata mesajlarını birleştir
                    const errors = [];
                    for (const key in data) {
                        if (Array.isArray(data[key])) {
                            errors.push(...data[key]);
                        } else if (typeof data[key] === 'string') {
                            errors.push(data[key]);
                        }
                    }
                    if (errors.length > 0) {
                        errorMessage = errors[0];
                    }
                }
                
                // Hata mesajını daha anlaşılır hale getir
                if (response.status === 401) {
                    // 401 Unauthorized - authentication hatası
                    if (data.detail) {
                        errorMessage = data.detail;
                    } else if (data.error) {
                        errorMessage = data.error;
                    } else {
                        errorMessage = 'E-posta veya şifre hatalı.';
                    }
                } else if (response.status === 404) {
                    // 404 Not Found
                    if (data.detail) {
                        errorMessage = data.detail;
                    } else {
                        errorMessage = 'İstenen kayıt bulunamadı.';
                    }
                } else if (response.status === 400) {
                    // 400 Bad Request - muhtemelen validation hatası
                    if (data.non_field_errors && Array.isArray(data.non_field_errors)) {
                        errorMessage = data.non_field_errors[0];
                    } else if (data.email && Array.isArray(data.email)) {
                        errorMessage = data.email[0];
                    } else if (data.password && Array.isArray(data.password)) {
                        errorMessage = data.password[0];
                    } else if (data.detail) {
                        errorMessage = data.detail;
                    }
                }
                
                // Hata detaylarını console'a yazdır
                console.error('API Error Details:', {
                    status: response.status,
                    statusText: response.statusText,
                    url: url,
                    data: data,
                    errorMessage: errorMessage
                });
                console.error('Full error data:', JSON.stringify(data, null, 2));
                
                throw new Error(errorMessage);
            }

            return data;
        } catch (error) {
            // Eğer zaten Error objesi ise, direkt fırlat
            if (error instanceof Error) {
                throw error;
            }
            // Aksi halde yeni Error oluştur
            throw new Error(error.message || 'Bir hata oluştu');
        }
    }

    async get(endpoint) {
        return this.request(endpoint, { method: 'GET' });
    }

    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }

    async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }

    async delete(endpoint) {
        return this.request(endpoint, { method: 'DELETE' });
    }

    getCookie(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    }
}

const api = new API();

