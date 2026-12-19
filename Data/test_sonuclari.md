# Test Senaryoları ve Sonuçları

Çalıştırma tarihi: 11.12.2026

| No | Amaç | İşlem | Beklenen | Gerçekleşen | Uygulamanın mesajı | Durum |
|---:|---|---|---|---|---|---|
| 1 | Geçerli bilgilerle kullanıcı ekleme | `POST /api/kullanicilar` | ok | ok | Test Senaryo eklendi. Şimdi bir abonelik başlatabilirsiniz. | Başarılı |
| 2 | Aynı e-postayla ikinci kullanıcı (büyük harfle) engellenir | `POST /api/kullanicilar` | hata | hata | Bu e-posta adresiyle kayıtlı bir kullanıcı zaten var. | Başarılı |
| 3 | Zorunlu alan (ad) boş bırakılamaz | `POST /api/kullanicilar` | hata | hata | Zorunlu alanları doldurun: ad. | Başarılı |
| 4 | Geçersiz e-posta biçimi reddedilir | `POST /api/kullanicilar` | hata | hata | E-posta adresi geçerli değil. ornek@alanadi.com biçiminde yazın. | Başarılı |
| 5 | Satıştan kalkmış pakete abonelik başlatılamaz | `POST /api/abonelikler` | hata | hata | Bu paket artık satışta değil. Satıştaki bir paket seçin. | Başarılı |
| 6 | Abonelik kayıt tarihinden önce başlayamaz | `POST /api/abonelikler` | hata | hata | Abonelik, kullanıcının kayıt tarihinden önce başlayamaz. | Başarılı |
| 7 | İleri tarihli abonelik başlatılamaz | `POST /api/abonelikler` | hata | hata | Abonelik başlangıcı ileri bir tarih olamaz. | Başarılı |
| 8 | Plus aboneliği başlatma | `POST /api/abonelikler` | ok | ok | Abonelik başlatıldı. | Başarılı |
| 9 | İkinci aktif abonelik engellenir (filtreli benzersiz indeks) | `POST /api/abonelikler` | hata | hata | Bu kullanıcının zaten aktif bir aboneliği var. Yeni abonelik yerine mevcut aboneliğin paketini değiştirin ya da önce iptal edin. | Başarılı |
| 10 | Aynı pakete geçiş engellenir | `POST /api/abonelikler/4024/paket` | hata | hata | Abonelik zaten bu pakette. Farklı bir paket seçin. | Başarılı |
| 11 | Plus'tan Pro'ya yükseltme (geçmişe kaydedilir) | `POST /api/abonelikler/4024/paket` | ok | ok | Paket değiştirildi ve geçmişe kaydedildi. | Başarılı |
| 12 | Negatif ödeme tutarı reddedilir | `POST /api/odemeler` | hata | hata | Ödeme tutarı negatif olamaz. | Başarılı |
| 13 | Dönem bitişi başlangıçtan önce olamaz | `POST /api/odemeler` | hata | hata | Dönem bitişi, dönem başlangıcından sonra olmalı. | Başarılı |
| 14 | İleri tarihli ödeme kaydedilemez | `POST /api/odemeler` | hata | hata | Ödeme tarihi ileri bir tarih olamaz. | Başarılı |
| 15 | Geçerli ödeme kaydı | `POST /api/odemeler` | ok | ok | Ödeme kaydedildi. | Başarılı |
| 16 | Aynı dönem iki kez tahsil edilemez | `POST /api/odemeler` | hata | hata | Bu abonelik dönemi için zaten başarılı bir ödeme var. Aynı dönem iki kez tahsil edilemez. | Başarılı |
| 17 | Bir aydan daha ileri dönemin ödemesi alınamaz | `POST /api/odemeler` | hata | hata | Bir dönemin ödemesi en fazla bir ay önceden alınabilir. | Başarılı |
| 18 | Başarılı ödeme silinemez | `DELETE /api/odemeler/9305` | hata | hata | Yalnızca başarısız ödeme kayıtları silinebilir; başarılı ödemeler muhasebe için saklanır. | Başarılı |
| 19 | Aktif aboneliği olan hesap kapatılamaz | `POST /api/kullanicilar/3685/durum` | hata | hata | Aktif aboneliği olan hesap kapatılamaz. Önce aboneliği iptal edin. | Başarılı |
| 20 | Aboneliği olan kullanıcı silinemez (FK) | `DELETE /api/kullanicilar/3685` | hata | hata | Bu kayıt silinemez çünkü ona bağlı başka kayıtlar (abonelik, ödeme vb.) var. Veri bütünlüğünü korumak için önce bağlı kayıtları kaldırın. | Başarılı |
| 21 | Olmayan kullanıcıya destek talebi açılamaz | `POST /api/destek` | hata | hata | olmayan@example.com adresiyle kayıtlı kullanıcı bulunamadı. | Başarılı |
| 22 | Destek talebi oluşturma | `POST /api/destek` | ok | ok | Destek talebi oluşturuldu. | Başarılı |
| 23 | Talebi çözüldü olarak kapatma | `POST /api/destek/1072/coz` | ok | ok | Talep çözüldü olarak kapatıldı. | Başarılı |
| 24 | Talebi silme | `DELETE /api/destek/1072` | ok | ok | Talep silindi. | Başarılı |
| 25 | İptal nedeni zorunludur | `POST /api/abonelikler/4024/iptal` | hata | hata | Zorunlu alanları doldurun: iptal nedeni. | Başarılı |
| 26 | Aboneliği iptal etme | `POST /api/abonelikler/4024/iptal` | ok | ok | Abonelik iptal edildi. | Başarılı |
| 27 | İptal edilmiş abonelik tekrar iptal edilemez | `POST /api/abonelikler/4024/iptal` | hata | hata | Yalnızca aktif abonelik iptal edilebilir. | Başarılı |
| 28 | Negatif paket ücreti reddedilir | `POST /api/paketler/3/fiyat` | hata | hata | Ücret negatif olamaz. | Başarılı |
| 29 | Yıllık ücret 12 aylıktan fazla olamaz | `POST /api/paketler/3/fiyat` | hata | hata | Yıllık ücret, 12 aylık ücretin toplamından fazla olamaz. | Başarılı |
| 30 | Paket fiyatını güncelleme | `POST /api/paketler/3/fiyat` | ok | ok | Fiyat güncellendi. Yeni fiyat bir sonraki ödeme döneminden itibaren geçerli. | Başarılı |
| 31 | Pakete özellik ekleme | `POST /api/paketler/1/ozellik` | ok | ok | Özellik pakete eklendi. | Başarılı |
| 32 | Aynı özellik pakete iki kez eklenemez | `POST /api/paketler/1/ozellik` | hata | hata | Bu özellik pakette zaten var. | Başarılı |
| 33 | Paketten özellik kaldırma | `DELETE /api/paketler/1/ozellik/3` | ok | ok | Özellik paketten kaldırıldı. | Başarılı |
| 34 | Kullanımdaki model paketlerden kaldırılamaz | `DELETE /api/modeller/3/paketler` | hata | hata | Yalnızca emekliye ayrılmış (aktif olmayan) modeller paketlerden kaldırılabilir. | Başarılı |
| 35 | Eski kullanım kayıtlarını silme | `POST /api/kullanicilar/3685/kullanim-arsivle` | ok | ok | 01.01.2026 öncesine ait 0 kullanım kaydı silindi. | Başarılı |
| 36 | Ekran verisi geliyor: / | `GET /` | ok | ok | HTTP 200 | Başarılı |
| 37 | Ekran verisi geliyor: /api/secenekler | `GET /api/secenekler` | ok | ok | HTTP 200 | Başarılı |
| 38 | Ekran verisi geliyor: /api/kullanicilar | `GET /api/kullanicilar` | ok | ok | HTTP 200 | Başarılı |
| 39 | Ekran verisi geliyor: /api/kullanicilar/3685 | `GET /api/kullanicilar/3685` | ok | ok | HTTP 200 | Başarılı |
| 40 | Ekran verisi geliyor: /api/abonelikler | `GET /api/abonelikler` | ok | ok | HTTP 200 | Başarılı |
| 41 | Ekran verisi geliyor: /api/odemeler | `GET /api/odemeler` | ok | ok | HTTP 200 | Başarılı |
| 42 | Ekran verisi geliyor: /api/paketler | `GET /api/paketler` | ok | ok | HTTP 200 | Başarılı |
| 43 | Ekran verisi geliyor: /api/destek | `GET /api/destek` | ok | ok | HTTP 200 | Başarılı |
| 44 | Ekran verisi geliyor: /api/veri | `GET /api/veri` | ok | ok | HTTP 200 | Başarılı |
| 45 | Ekran verisi geliyor: /api/sorgular | `GET /api/sorgular` | ok | ok | HTTP 200 | Başarılı |
| 46 | Kullanıcı arama ve filtreleme | `GET /api/kullanicilar?q=yilmaz&paket=3&ulke=1` | ok | ok | HTTP 200 | Başarılı |
| 47 | Boş sonuç: eşleşmeyen arama | `GET /api/kullanicilar?q=zzzzyyyy` | ok | ok | HTTP 200 | Başarılı |
| 48 | Ödemeleri tutar ve tarih aralığıyla filtreleme | `GET /api/odemeler?durum=basarili&min=500&max=1000&bas=2026-01-01&bit=2026-06-30` | ok | ok | HTTP 200 | Başarılı |
| 49 | Abonelikleri durum ve paket ile filtreleme | `GET /api/abonelikler?durum=iptal&paket=3` | ok | ok | HTTP 200 | Başarılı |
| 50 | Destek taleplerini kategori ile filtreleme | `GET /api/destek?kategori=kota` | ok | ok | HTTP 200 | Başarılı |
| 51 | Aktif abonelikleri CSV olarak dışa aktarma | `GET /api/disa-aktar?format=csv` | ok | ok | HTTP 200 | Başarılı |
| 52 | Dashboard verisi (filtreli) | `GET /api/dashboard?bas=2026-01-01&bit=2026-12-10&paket=3&ulke=1` | ok | ok | HTTP 200 | Başarılı |
| 53 | Dashboard'da ters tarih aralığı reddedilir | `GET /api/dashboard` | hata | hata | Başlangıç tarihi bitiş tarihinden sonra olamaz. | Başarılı |
| 54 | Sorgu paneli: parametreli sorgu çalışır | `POST /api/sorgu/3` | ok | ok | 10 kayıt | Başarılı |
| 55 | Sorgu paneli: hatalı tarih girdisi reddedilir | `POST /api/sorgu/3` | hata | hata | “Başlangıç” için geçerli bir değer girin. | Başarılı |
| 56 | SQL injection denemesi etkisiz kalır | `POST /api/sorgu/17` | ok | ok | 0 kayıt | Başarılı |
