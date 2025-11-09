# Üniversite Online Sınav Sistemi

Django backend ve React.js frontend (JSX olmadan) ile geliştirilmiş online sınav sistemi.

## Özellikler

- **4 Rol Sistemi**: Admin, Bölüm Başkanı, Öğretim Üyesi, Öğrenci
- **Sınav Yönetimi**: Vize ve Final sınavları oluşturma
- **Otomatik Not Hesaplama**: Sınav sonunda otomatik puanlama
- **WebSocket Desteği**: Gerçek zamanlı sınav timer
- **Rastgele Soru Havuzu**: Her öğrenci için farklı soru sırası

## Kurulum

### Gereksinimler

- Python 3.8+
- PostgreSQL
- Redis (WebSocket için)

### Adımlar

1. **Virtual Environment Aktifleştir**
```bash
.\venv\Scripts\Activate.ps1  # Windows
# veya
source venv/bin/activate  # Linux/Mac
```

2. **PostgreSQL Veritabanı Oluştur**
```sql
CREATE DATABASE sinavsistemi;
```

3. **Veritabanı Migrasyonları**
```bash
cd backend
python manage.py makemigrations
python manage.py migrate
```

4. **Superuser Oluştur**
```bash
python manage.py createsuperuser
```

5. **Redis Başlat** (WebSocket için)
```bash
redis-server
```

6. **Django Sunucusunu Başlat**
```bash
python manage.py runserver
```

## Kullanım

1. Admin panelinden kullanıcılar, dersler ve atamaları oluşturun
2. Öğretim üyeleri sınav oluşturup soru ekleyebilir
3. Öğrenciler sınav zamanında sınava katılabilir
4. Sınav sonunda notlar otomatik hesaplanır

## API Endpoints

- `/api/auth/login/` - Giriş
- `/api/auth/logout/` - Çıkış
- `/api/courses/` - Ders yönetimi
- `/api/exams/` - Sınav yönetimi
- `/api/questions/` - Soru yönetimi
- `/api/results/` - Not görüntüleme

## Notlar

- PostgreSQL bağlantı bilgileri `backend/config/settings.py` dosyasında varsayılan olarak ayarlanmıştır
- Otomatik sınav bitiş kontrolü için: `python manage.py auto_submit_exams` komutunu periyodik olarak çalıştırın

