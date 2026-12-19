-- ======================================================================
--  SOLEA AI – Yapay Zekâ Uygulaması Abonelik Yönetim Sistemi
--  TumKodlar.sql  (otomatik üretildi: Scripts/build_tumkodlar.py)
--  Veritabanı: Microsoft SQL Server 2017 ve üzeri
--
--  Bölümler
--   1. Veritabanı, tablolar ve kısıtlar   4. Analiz sorguları (30 adet)
--   2. Referans veriler (INSERT)          5. INSERT / UPDATE / DELETE (16 adet)
--   3. View'lar (3 adet)                  6. Veri tutarlılık kontrolleri
--
--  Toplu veriler (kullanıcı, abonelik, ödeme, kullanım ...) Scripts/load_data.py ile
--  CSV dosyalarından aktarılır; tam veri için Database.bak dosyasını geri yükleyin.
--  SSMS'te tamamını (F5) ya da bir sorguyu seçip tek başına çalıştırabilirsiniz.
-- ======================================================================

-- ======================================================================
--  1. VERİTABANI, TABLOLAR, PK / FK VE KISITLAR
-- ======================================================================
IF DB_ID(N'SoleaAI') IS NULL CREATE DATABASE [SoleaAI];
GO
USE [SoleaAI];
GO
-- =====================================================================
--  SOLEA AI – Yapay Zekâ Uygulaması Abonelik Yönetim Sistemi
--  01_schema.sql : Tablolar, PK / FK ve kısıtlar (Microsoft SQL Server 2017+)
-- =====================================================================
--  Tablo listesi (18 tablo)
--   Konum      : ulke, sehir
--   Kullanıcı  : organizasyon, kullanici
--   Ürün       : paket, ozellik, paket_ozellik (N-N), ai_model, paket_model (N-N)
--   Abonelik   : abonelik, paket_degisikligi, iptal_nedeni, iptal_kaydi (1-1)
--   Ödeme      : odeme_yontemi, odeme
--   Kullanım   : kullanim_kaydi
--   Destek     : destek_talebi
--   Sistem     : veri_aktarimi
--
--  Notlar
--   * Türkçe karakterler için metin alanları NVARCHAR'dır.
--   * Tüm kısıtlara açık isim verildi (ör. chk_odeme_tutar). Uygulama, veritabanının
--     reddettiği işlemde kısıt adına bakarak kullanıcıya anlaşılır mesaj gösterir.
-- =====================================================================

-- Önce view'lar ve tablolar (bağımlılık sırasının tersiyle) silinir
DROP VIEW IF EXISTS v_kullanici_aylik_kullanim, v_aylik_gelir, v_aktif_abonelikler;
DROP TABLE IF EXISTS veri_aktarimi, destek_talebi, kullanim_kaydi, odeme, odeme_yontemi, iptal_kaydi,
                     iptal_nedeni, paket_degisikligi, abonelik, paket_model, ai_model, paket_ozellik,
                     ozellik, paket, kullanici, organizasyon, sehir, ulke;

-- ---------------------------------------------------------------------
-- 1) ULKE : Kullanıcıların bulunduğu ülkeler (bolge = pazar bölgesi)
-- ---------------------------------------------------------------------
CREATE TABLE ulke (
    ulke_id     INT IDENTITY(1,1) CONSTRAINT pk_ulke PRIMARY KEY,
    ad          NVARCHAR(80)  NOT NULL CONSTRAINT uq_ulke_ad UNIQUE,
    iso_kod     CHAR(2)       NOT NULL CONSTRAINT uq_ulke_iso UNIQUE,
    bolge       NVARCHAR(40)  NOT NULL
);

-- ---------------------------------------------------------------------
-- 2) SEHIR : Ülkeye bağlı şehirler (ulke 1 - N sehir)
-- ---------------------------------------------------------------------
CREATE TABLE sehir (
    sehir_id    INT IDENTITY(1,1) CONSTRAINT pk_sehir PRIMARY KEY,
    ulke_id     INT           NOT NULL CONSTRAINT fk_sehir_ulke REFERENCES ulke(ulke_id),
    ad          NVARCHAR(80)  NOT NULL,
    CONSTRAINT uq_sehir_ulke UNIQUE (ulke_id, ad)       -- aynı ülkede aynı şehir iki kez olamaz
);

-- ---------------------------------------------------------------------
-- 3) ORGANIZASYON : Ekip paketini kullanan şirket / kurumlar
-- ---------------------------------------------------------------------
CREATE TABLE organizasyon (
    organizasyon_id  INT IDENTITY(1,1) CONSTRAINT pk_organizasyon PRIMARY KEY,
    ad               NVARCHAR(120) NOT NULL,
    vergi_no         VARCHAR(20)   NOT NULL CONSTRAINT uq_organizasyon_vergi UNIQUE,
    sektor           NVARCHAR(60)  NOT NULL,
    sehir_id         INT           NOT NULL CONSTRAINT fk_organizasyon_sehir REFERENCES sehir(sehir_id),
    kayit_tarihi     DATE          NOT NULL CONSTRAINT df_organizasyon_kayit DEFAULT CAST(GETDATE() AS DATE)
);

-- ---------------------------------------------------------------------
-- 4) KULLANICI : Uygulamaya kayıtlı kişiler (organizasyon_id boşsa bireysel)
-- ---------------------------------------------------------------------
CREATE TABLE kullanici (
    kullanici_id     INT IDENTITY(1,1) CONSTRAINT pk_kullanici PRIMARY KEY,
    ad               NVARCHAR(60)  NOT NULL,
    soyad            NVARCHAR(60)  NOT NULL,
    eposta           NVARCHAR(150) NOT NULL CONSTRAINT uq_kullanici_eposta UNIQUE,
    sehir_id         INT           NOT NULL CONSTRAINT fk_kullanici_sehir REFERENCES sehir(sehir_id),
    organizasyon_id  INT           NULL CONSTRAINT fk_kullanici_organizasyon
                                   REFERENCES organizasyon(organizasyon_id) ON DELETE SET NULL,
    ogrenci_mi       BIT           NOT NULL CONSTRAINT df_kullanici_ogrenci DEFAULT 0,
    kayit_tarihi     DATE          NOT NULL CONSTRAINT df_kullanici_kayit DEFAULT CAST(GETDATE() AS DATE),
    hesap_durumu     VARCHAR(10)   NOT NULL CONSTRAINT df_kullanici_durum DEFAULT 'aktif',
    CONSTRAINT chk_kullanici_durum CHECK (hesap_durumu IN ('aktif', 'askida', 'kapali')),
    CONSTRAINT chk_eposta_format   CHECK (eposta LIKE '%_@_%._%')
);

-- ---------------------------------------------------------------------
-- 5) PAKET : Satılan abonelik planları (Ücretsiz, Plus, Pro, Ekip)
-- ---------------------------------------------------------------------
CREATE TABLE paket (
    paket_id             INT IDENTITY(1,1) CONSTRAINT pk_paket PRIMARY KEY,
    ad                   NVARCHAR(40)   NOT NULL CONSTRAINT uq_paket_ad UNIQUE,
    aylik_ucret          DECIMAL(10,2)  NOT NULL CONSTRAINT df_paket_aylik DEFAULT 0,
    yillik_ucret         DECIMAL(10,2)  NOT NULL CONSTRAINT df_paket_yillik DEFAULT 0,
    aylik_token_kotasi   BIGINT         NOT NULL,
    gunluk_mesaj_limiti  INT            NULL,                -- NULL = sınırsız
    seviye               SMALLINT       NOT NULL CONSTRAINT uq_paket_seviye UNIQUE,  -- yükseltme/düşürme kıyası
    satista_mi           BIT            NOT NULL CONSTRAINT df_paket_satista DEFAULT 1,
    aciklama             NVARCHAR(500)  NULL,
    CONSTRAINT chk_paket_aylik_ucret  CHECK (aylik_ucret >= 0),
    CONSTRAINT chk_paket_yillik_ucret CHECK (yillik_ucret >= 0),
    CONSTRAINT chk_paket_kota         CHECK (aylik_token_kotasi > 0),
    CONSTRAINT chk_paket_mesaj        CHECK (gunluk_mesaj_limiti > 0),
    CONSTRAINT chk_paket_seviye       CHECK (seviye BETWEEN 1 AND 10)
);

-- ---------------------------------------------------------------------
-- 6) OZELLIK : Paketlerde sunulan özellikler (görsel üretme, dosya yükleme…)
-- ---------------------------------------------------------------------
CREATE TABLE ozellik (
    ozellik_id  INT IDENTITY(1,1) CONSTRAINT pk_ozellik PRIMARY KEY,
    ad          NVARCHAR(60)  NOT NULL CONSTRAINT uq_ozellik_ad UNIQUE,
    aciklama    NVARCHAR(500) NULL
);

-- ---------------------------------------------------------------------
-- 7) PAKET_OZELLIK : Hangi pakette hangi özellik var (paket N - N ozellik)
-- ---------------------------------------------------------------------
CREATE TABLE paket_ozellik (
    paket_id    INT NOT NULL CONSTRAINT fk_po_paket   REFERENCES paket(paket_id)     ON DELETE CASCADE,
    ozellik_id  INT NOT NULL CONSTRAINT fk_po_ozellik REFERENCES ozellik(ozellik_id) ON DELETE CASCADE,
    CONSTRAINT pk_paket_ozellik PRIMARY KEY (paket_id, ozellik_id)
);

-- ---------------------------------------------------------------------
-- 8) AI_MODEL : Uygulamadaki yapay zekâ modelleri
--    Maliyet = şirketin 1 milyon token için katlandığı iç maliyet (USD)
-- ---------------------------------------------------------------------
CREATE TABLE ai_model (
    model_id              INT IDENTITY(1,1) CONSTRAINT pk_ai_model PRIMARY KEY,
    ad                    NVARCHAR(40)  NOT NULL CONSTRAINT uq_ai_model_ad UNIQUE,
    tur                   VARCHAR(20)   NOT NULL,
    girdi_maliyet_milyon  DECIMAL(8,3)  NOT NULL,
    cikti_maliyet_milyon  DECIMAL(8,3)  NOT NULL,
    yayin_tarihi          DATE          NOT NULL,
    aktif_mi              BIT           NOT NULL CONSTRAINT df_ai_model_aktif DEFAULT 1,
    CONSTRAINT chk_ai_model_tur     CHECK (tur IN ('metin', 'gorsel', 'kod', 'ses')),
    CONSTRAINT chk_ai_model_maliyet CHECK (girdi_maliyet_milyon >= 0 AND cikti_maliyet_milyon >= 0)
);

-- ---------------------------------------------------------------------
-- 9) PAKET_MODEL : Hangi pakette hangi modele erişilebilir (paket N - N ai_model)
-- ---------------------------------------------------------------------
CREATE TABLE paket_model (
    paket_id  INT NOT NULL CONSTRAINT fk_pm_paket REFERENCES paket(paket_id)    ON DELETE CASCADE,
    model_id  INT NOT NULL CONSTRAINT fk_pm_model REFERENCES ai_model(model_id) ON DELETE CASCADE,
    CONSTRAINT pk_paket_model PRIMARY KEY (paket_id, model_id)
);

-- ---------------------------------------------------------------------
-- 10) ABONELIK : Kullanıcının bir pakete aboneliği
--     paket_id her zaman GÜNCEL paketi gösterir; geçmiş paket_degisikligi'nde.
-- ---------------------------------------------------------------------
CREATE TABLE abonelik (
    abonelik_id        INT IDENTITY(1,1) CONSTRAINT pk_abonelik PRIMARY KEY,
    kullanici_id       INT          NOT NULL CONSTRAINT fk_abonelik_kullanici REFERENCES kullanici(kullanici_id),
    paket_id           INT          NOT NULL CONSTRAINT fk_abonelik_paket     REFERENCES paket(paket_id),
    odeme_periyodu     VARCHAR(10)  NOT NULL CONSTRAINT df_abonelik_periyot DEFAULT 'aylik',
    baslangic_tarihi   DATE         NOT NULL CONSTRAINT df_abonelik_baslangic DEFAULT CAST(GETDATE() AS DATE),
    bitis_tarihi       DATE         NULL,
    durum              VARCHAR(10)  NOT NULL CONSTRAINT df_abonelik_durum DEFAULT 'aktif',
    otomatik_yenileme  BIT          NOT NULL CONSTRAINT df_abonelik_yenileme DEFAULT 1,
    CONSTRAINT chk_abonelik_periyot CHECK (odeme_periyodu IN ('aylik', 'yillik')),
    CONSTRAINT chk_abonelik_durum   CHECK (durum IN ('aktif', 'iptal', 'sona_erdi')),
    CONSTRAINT chk_abonelik_tarih   CHECK (bitis_tarihi IS NULL OR bitis_tarihi >= baslangic_tarihi),
    CONSTRAINT chk_aktif_bitis      CHECK (durum <> 'aktif' OR bitis_tarihi IS NULL)
);
-- İş kuralı: Bir kullanıcının aynı anda yalnızca 1 aktif aboneliği olabilir (filtreli benzersiz indeks)
CREATE UNIQUE INDEX uq_tek_aktif_abonelik ON abonelik (kullanici_id) WHERE durum = 'aktif';

-- ---------------------------------------------------------------------
-- 11) PAKET_DEGISIKLIGI : Yükseltme / düşürme geçmişi
-- ---------------------------------------------------------------------
CREATE TABLE paket_degisikligi (
    degisiklik_id      INT IDENTITY(1,1) CONSTRAINT pk_paket_degisikligi PRIMARY KEY,
    abonelik_id        INT          NOT NULL CONSTRAINT fk_pd_abonelik REFERENCES abonelik(abonelik_id) ON DELETE CASCADE,
    eski_paket_id      INT          NOT NULL CONSTRAINT fk_pd_eski_paket REFERENCES paket(paket_id),
    yeni_paket_id      INT          NOT NULL CONSTRAINT fk_pd_yeni_paket REFERENCES paket(paket_id),
    degisiklik_tarihi  DATE         NOT NULL CONSTRAINT df_pd_tarih DEFAULT CAST(GETDATE() AS DATE),
    degisiklik_tipi    VARCHAR(10)  NOT NULL,
    CONSTRAINT chk_pd_tip       CHECK (degisiklik_tipi IN ('yukseltme', 'dusurme')),
    CONSTRAINT chk_farkli_paket CHECK (eski_paket_id <> yeni_paket_id)
);

-- ---------------------------------------------------------------------
-- 12) IPTAL_NEDENI : Sabit iptal nedenleri listesi
-- ---------------------------------------------------------------------
CREATE TABLE iptal_nedeni (
    neden_id  INT IDENTITY(1,1) CONSTRAINT pk_iptal_nedeni PRIMARY KEY,
    ad        NVARCHAR(80) NOT NULL CONSTRAINT uq_iptal_nedeni_ad UNIQUE
);

-- ---------------------------------------------------------------------
-- 13) IPTAL_KAYDI : İptal edilen aboneliğin detayı (abonelik 1 - 1 iptal_kaydi)
--     PK aynı zamanda FK olduğu için bir aboneliğin en fazla 1 iptal kaydı olur.
-- ---------------------------------------------------------------------
CREATE TABLE iptal_kaydi (
    abonelik_id    INT           NOT NULL CONSTRAINT pk_iptal_kaydi PRIMARY KEY
                                 CONSTRAINT fk_iptal_abonelik REFERENCES abonelik(abonelik_id) ON DELETE CASCADE,
    neden_id       INT           NOT NULL CONSTRAINT fk_iptal_neden REFERENCES iptal_nedeni(neden_id),
    iptal_tarihi   DATE          NOT NULL CONSTRAINT df_iptal_tarih DEFAULT CAST(GETDATE() AS DATE),
    geri_bildirim  NVARCHAR(500) NULL
);

-- ---------------------------------------------------------------------
-- 14) ODEME_YONTEMI : Kredi kartı, banka kartı, dijital cüzdan, havale
-- ---------------------------------------------------------------------
CREATE TABLE odeme_yontemi (
    yontem_id  INT IDENTITY(1,1) CONSTRAINT pk_odeme_yontemi PRIMARY KEY,
    ad         NVARCHAR(40) NOT NULL CONSTRAINT uq_odeme_yontemi_ad UNIQUE
);

-- ---------------------------------------------------------------------
-- 15) ODEME : Abonelik dönemi için alınan ödemeler
-- ---------------------------------------------------------------------
CREATE TABLE odeme (
    odeme_id          INT IDENTITY(1,1) CONSTRAINT pk_odeme PRIMARY KEY,
    abonelik_id       INT            NOT NULL CONSTRAINT fk_odeme_abonelik REFERENCES abonelik(abonelik_id),
    yontem_id         INT            NOT NULL CONSTRAINT fk_odeme_yontem   REFERENCES odeme_yontemi(yontem_id),
    tutar             DECIMAL(10,2)  NOT NULL,
    para_birimi       CHAR(3)        NOT NULL CONSTRAINT df_odeme_para DEFAULT 'TRY',
    odeme_tarihi      DATE           NOT NULL CONSTRAINT df_odeme_tarih DEFAULT CAST(GETDATE() AS DATE),
    donem_baslangic   DATE           NOT NULL,
    donem_bitis       DATE           NOT NULL,
    durum             VARCHAR(10)    NOT NULL CONSTRAINT df_odeme_durum DEFAULT 'basarili',
    CONSTRAINT chk_odeme_tutar CHECK (tutar >= 0),
    CONSTRAINT chk_odeme_durum CHECK (durum IN ('basarili', 'basarisiz', 'iade')),
    CONSTRAINT chk_odeme_donem CHECK (donem_bitis > donem_baslangic)
);
-- İş kuralı: Aynı abonelik dönemi iki kez başarılı şekilde tahsil edilemez
CREATE UNIQUE INDEX uq_cift_tahsilat ON odeme (abonelik_id, donem_baslangic) WHERE durum = 'basarili';

-- ---------------------------------------------------------------------
-- 16) KULLANIM_KAYDI : Kullanıcının günlük model kullanımı (token, istek)
-- ---------------------------------------------------------------------
CREATE TABLE kullanim_kaydi (
    kayit_id      BIGINT IDENTITY(1,1) CONSTRAINT pk_kullanim_kaydi PRIMARY KEY,
    kullanici_id  INT     NOT NULL CONSTRAINT fk_kullanim_kullanici REFERENCES kullanici(kullanici_id) ON DELETE CASCADE,
    model_id      INT     NOT NULL CONSTRAINT fk_kullanim_model REFERENCES ai_model(model_id),
    tarih         DATE    NOT NULL,
    istek_sayisi  INT     NOT NULL CONSTRAINT df_kullanim_istek DEFAULT 0,
    girdi_token   BIGINT  NOT NULL CONSTRAINT df_kullanim_girdi DEFAULT 0,
    cikti_token   BIGINT  NOT NULL CONSTRAINT df_kullanim_cikti DEFAULT 0,
    CONSTRAINT chk_kullanim_degerler CHECK (istek_sayisi >= 0 AND girdi_token >= 0 AND cikti_token >= 0),
    CONSTRAINT uq_gunluk_kullanim UNIQUE (kullanici_id, model_id, tarih)   -- tekrar kayıt engeli
);

-- ---------------------------------------------------------------------
-- 17) DESTEK_TALEBI : Kullanıcıların destek talepleri
-- ---------------------------------------------------------------------
CREATE TABLE destek_talebi (
    talep_id          INT IDENTITY(1,1) CONSTRAINT pk_destek_talebi PRIMARY KEY,
    kullanici_id      INT           NOT NULL CONSTRAINT fk_destek_kullanici REFERENCES kullanici(kullanici_id) ON DELETE CASCADE,
    kategori          VARCHAR(20)   NOT NULL,
    konu              NVARCHAR(150) NOT NULL,
    oncelik           VARCHAR(10)   NOT NULL CONSTRAINT df_destek_oncelik DEFAULT 'normal',
    durum             VARCHAR(10)   NOT NULL CONSTRAINT df_destek_durum DEFAULT 'acik',
    olusturma_tarihi  DATETIME2(0)  NOT NULL CONSTRAINT df_destek_olusturma DEFAULT SYSDATETIME(),
    kapanis_tarihi    DATETIME2(0)  NULL,
    CONSTRAINT chk_destek_kategori CHECK (kategori IN ('odeme', 'teknik', 'hesap', 'kota', 'diger')),
    CONSTRAINT chk_destek_oncelik  CHECK (oncelik IN ('dusuk', 'normal', 'yuksek')),
    CONSTRAINT chk_destek_durum    CHECK (durum IN ('acik', 'islemde', 'cozuldu')),
    CONSTRAINT chk_talep_kapanis   CHECK (kapanis_tarihi IS NULL OR kapanis_tarihi >= olusturma_tarihi),
    CONSTRAINT chk_cozuldu_kapanis CHECK (durum <> 'cozuldu' OR kapanis_tarihi IS NOT NULL)
);

-- ---------------------------------------------------------------------
-- 18) VERI_AKTARIMI : Hangi kaynak dosyadan ne zaman kaç kayıt aktarıldığı
--     (İş kuralı: kaynak ve güncelleme tarihlerinin saklanması)
-- ---------------------------------------------------------------------
CREATE TABLE veri_aktarimi (
    aktarim_id        INT IDENTITY(1,1) CONSTRAINT pk_veri_aktarimi PRIMARY KEY,
    hedef_tablo       NVARCHAR(40)  NOT NULL,
    kaynak_dosya      NVARCHAR(200) NOT NULL,
    aktarim_zamani    DATETIME2(0)  NOT NULL CONSTRAINT df_aktarim_zaman DEFAULT SYSDATETIME(),
    okunan_kayit      INT           NOT NULL,
    eklenen_kayit     INT           NOT NULL,
    reddedilen_kayit  INT           NOT NULL CONSTRAINT df_aktarim_red DEFAULT 0,
    notlar            NVARCHAR(1000) NULL,
    CONSTRAINT chk_aktarim_sayilar CHECK (okunan_kayit >= 0 AND eklenen_kayit >= 0 AND reddedilen_kayit >= 0),
    CONSTRAINT chk_aktarim_toplam  CHECK (eklenen_kayit + reddedilen_kayit <= okunan_kayit)
);

-- Sık filtrelenen sütunlar için indeksler
CREATE INDEX ix_kullanim_tarih     ON kullanim_kaydi (tarih) INCLUDE (kullanici_id, model_id, istek_sayisi, girdi_token, cikti_token);
CREATE INDEX ix_kullanim_kullanici ON kullanim_kaydi (kullanici_id, tarih);
CREATE INDEX ix_odeme_tarih        ON odeme (odeme_tarihi);
CREATE INDEX ix_odeme_abonelik     ON odeme (abonelik_id);
CREATE INDEX ix_abonelik_kullanici ON abonelik (kullanici_id);
CREATE INDEX ix_abonelik_paket     ON abonelik (paket_id);
CREATE INDEX ix_kullanici_sehir    ON kullanici (sehir_id);
GO

-- ======================================================================
--  2. REFERANS VERİLER (INSERT)
-- ======================================================================

-- ulke (8 kayıt)
SET IDENTITY_INSERT ulke ON;
INSERT INTO ulke (ulke_id, ad, iso_kod, bolge) VALUES
    (1, N'Türkiye', N'TR', N'Türkiye'),
    (2, N'Almanya', N'DE', N'Avrupa'),
    (3, N'Hollanda', N'NL', N'Avrupa'),
    (4, N'Fransa', N'FR', N'Avrupa'),
    (5, N'Birleşik Krallık', N'GB', N'Avrupa'),
    (6, N'Amerika Birleşik Devletleri', N'US', N'Kuzey Amerika'),
    (7, N'Azerbaycan', N'AZ', N'Kafkasya ve Orta Asya'),
    (8, N'Birleşik Arap Emirlikleri', N'AE', N'Orta Doğu');
SET IDENTITY_INSERT ulke OFF;

-- sehir (38 kayıt)
SET IDENTITY_INSERT sehir ON;
INSERT INTO sehir (sehir_id, ulke_id, ad) VALUES
    (1, 1, N'İstanbul'),
    (2, 1, N'Ankara'),
    (3, 1, N'İzmir'),
    (4, 1, N'Bursa'),
    (5, 1, N'Antalya'),
    (6, 1, N'Kocaeli'),
    (7, 1, N'Konya'),
    (8, 1, N'Adana'),
    (9, 1, N'Gaziantep'),
    (10, 1, N'Eskişehir'),
    (11, 1, N'Kayseri'),
    (12, 1, N'Mersin'),
    (13, 1, N'Samsun'),
    (14, 1, N'Trabzon'),
    (15, 1, N'Diyarbakır'),
    (16, 1, N'Sakarya'),
    (17, 1, N'Denizli'),
    (18, 1, N'Tekirdağ'),
    (19, 1, N'Malatya'),
    (20, 1, N'Erzurum'),
    (21, 2, N'Berlin'),
    (22, 2, N'Köln'),
    (23, 2, N'Münih'),
    (24, 2, N'Frankfurt'),
    (25, 2, N'Hamburg'),
    (26, 3, N'Amsterdam'),
    (27, 3, N'Rotterdam'),
    (28, 4, N'Paris'),
    (29, 4, N'Lyon'),
    (30, 5, N'Londra'),
    (31, 5, N'Manchester'),
    (32, 6, N'New York'),
    (33, 6, N'San Francisco'),
    (34, 6, N'Austin'),
    (35, 7, N'Bakü'),
    (36, 7, N'Gence'),
    (37, 8, N'Dubai'),
    (38, 8, N'Abu Dabi');
SET IDENTITY_INSERT sehir OFF;

-- paket (5 kayıt)
SET IDENTITY_INSERT paket ON;
INSERT INTO paket (paket_id, ad, aylik_ucret, yillik_ucret, aylik_token_kotasi, gunluk_mesaj_limiti, seviye, satista_mi, aciklama) VALUES
    (1, N'Ücretsiz', 0, 0, 75000, 30, 1, 1, N'Solea Lite modeliyle temel sohbet. Günlük mesaj ve aylık token sınırı vardır.'),
    (2, N'Başlangıç', 199, 1990, 400000, 100, 2, 0, N'İlk dönem paketi. 01.07.2025 itibarıyla yeni satışa kapatıldı.'),
    (3, N'Plus', 399, 3990, 1500000, 250, 3, 1, N'Bireysel kullanıcılar için: görsel üretme, kod yorumlayıcı ve dosya yükleme.'),
    (4, N'Pro', 999, 9990, 6000000, NULL, 4, 1, N'Yoğun kullanıcılar için tüm modeller, uzun bağlam ve öncelikli erişim.'),
    (5, N'Ekip', 749, 7490, 4000000, NULL, 5, 1, N'Kurumlar için kullanıcı başı fiyatlandırma, ortak çalışma alanı ve yönetim paneli.');
SET IDENTITY_INSERT paket OFF;

-- ozellik (14 kayıt)
SET IDENTITY_INSERT ozellik ON;
INSERT INTO ozellik (ozellik_id, ad, aciklama) VALUES
    (1, N'Temel sohbet', N'Metin tabanlı soru-cevap'),
    (2, N'Web araması', N'Yanıtlarda güncel web kaynaklarını kullanma'),
    (3, N'Dosya yükleme', N'PDF, Word ve tablo dosyalarını analiz etme'),
    (4, N'Görsel üretme', N'Metinden görsel oluşturma'),
    (5, N'Kod yorumlayıcı', N'Kod çalıştırma ve veri analizi'),
    (6, N'Proje klasörleri', N'Sohbetleri projelere göre düzenleme'),
    (7, N'Sesli sohbet', N'Gerçek zamanlı sesli konuşma'),
    (8, N'Uzun bağlam penceresi', N'Çok uzun belgelerle çalışabilme'),
    (9, N'Öncelikli erişim', N'Yoğun saatlerde öncelikli yanıt'),
    (10, N'API erişimi', N'Geliştiriciler için API anahtarı'),
    (11, N'Gelişmiş veri analizi', N'Büyük veri setleri üzerinde analiz ve grafik'),
    (12, N'Ekip yönetim paneli', N'Üye ekleme, yetki ve kullanım raporları'),
    (13, N'Ortak çalışma alanı', N'Ekip içinde paylaşılan sohbet ve dosyalar'),
    (14, N'Ajan modu (beta)', N'Çok adımlı görevleri otomatik yürütme – henüz hiçbir pakette yok');
SET IDENTITY_INSERT ozellik OFF;

-- paket_ozellik (35 kayıt)
INSERT INTO paket_ozellik (paket_id, ozellik_id) VALUES
    (1, 1),
    (2, 1),
    (3, 1),
    (4, 1),
    (5, 1),
    (1, 2),
    (2, 2),
    (3, 2),
    (4, 2),
    (5, 2),
    (2, 3),
    (3, 3),
    (4, 3),
    (5, 3),
    (3, 4),
    (4, 4),
    (5, 4),
    (3, 5),
    (4, 5),
    (5, 5),
    (3, 6),
    (4, 6),
    (5, 6),
    (4, 7),
    (5, 7),
    (4, 8),
    (5, 8),
    (4, 9),
    (5, 9),
    (4, 10),
    (5, 10),
    (4, 11),
    (5, 11),
    (5, 12),
    (5, 13);

-- ai_model (7 kayıt)
SET IDENTITY_INSERT ai_model ON;
INSERT INTO ai_model (model_id, ad, tur, girdi_maliyet_milyon, cikti_maliyet_milyon, yayin_tarihi, aktif_mi) VALUES
    (1, N'Solea Lite', N'metin', 0.1, 0.4, '2025-01-01', 1),
    (2, N'Solea Classic', N'metin', 1.0, 4.0, '2025-01-01', 0),
    (3, N'Solea Pro', N'metin', 1.5, 6.0, '2025-01-01', 1),
    (4, N'Solea Coder', N'kod', 2.0, 8.0, '2025-04-01', 1),
    (5, N'Solea Vision', N'gorsel', 3.0, 12.0, '2025-06-01', 1),
    (6, N'Solea Ultra', N'metin', 5.0, 25.0, '2025-09-15', 1),
    (7, N'Solea Voice', N'ses', 2.5, 10.0, '2026-03-01', 1);
SET IDENTITY_INSERT ai_model OFF;

-- paket_model (23 kayıt)
INSERT INTO paket_model (paket_id, model_id) VALUES
    (1, 1),
    (2, 1),
    (2, 2),
    (2, 3),
    (3, 1),
    (3, 2),
    (3, 3),
    (3, 4),
    (3, 5),
    (4, 1),
    (4, 2),
    (4, 3),
    (4, 4),
    (4, 5),
    (4, 6),
    (4, 7),
    (5, 1),
    (5, 2),
    (5, 3),
    (5, 4),
    (5, 5),
    (5, 6),
    (5, 7);

-- iptal_nedeni (8 kayıt)
SET IDENTITY_INSERT iptal_nedeni ON;
INSERT INTO iptal_nedeni (neden_id, ad) VALUES
    (1, N'Fiyat yüksek'),
    (2, N'Kullanım ihtiyacı azaldı'),
    (3, N'Rakip uygulamaya geçiş'),
    (4, N'Token kotası yetersiz'),
    (5, N'Teknik sorunlar'),
    (6, N'Yanıt kalitesinden memnun değilim'),
    (7, N'Geçici ara veriyorum'),
    (8, N'Diğer');
SET IDENTITY_INSERT iptal_nedeni OFF;

-- odeme_yontemi (4 kayıt)
SET IDENTITY_INSERT odeme_yontemi ON;
INSERT INTO odeme_yontemi (yontem_id, ad) VALUES
    (1, N'Kredi kartı'),
    (2, N'Banka kartı'),
    (3, N'Dijital cüzdan'),
    (4, N'Havale/EFT');
SET IDENTITY_INSERT odeme_yontemi OFF;
GO

-- ======================================================================
--  3. VIEW'LAR
-- ======================================================================
-- =====================================================================
--  SOLEA AI – 02_views.sql : Analiz ve raporlama için VIEW tanımları
--  (SQL Server'da CREATE VIEW kendi batch'inde olmalıdır; aralarındaki GO bu yüzden var)
-- =====================================================================

-- ---------------------------------------------------------------------
-- VIEW 1: v_aktif_abonelikler
-- Amaç : Aktif aboneliklerin kullanıcı, paket ve konum bilgisiyle birlikte
--        tek yerden okunması. Her aboneliğin aylık gelire katkısı (MRR)
--        CASE WHEN ile hesaplanır: yıllık ödeme 12'ye bölünür, öğrencilere
--        Plus/Pro'da %40 indirim uygulanır.
-- ---------------------------------------------------------------------
CREATE OR ALTER VIEW v_aktif_abonelikler AS
SELECT  a.abonelik_id,
        u.kullanici_id,
        CONCAT(u.ad, N' ', u.soyad)                  AS kullanici,
        u.ogrenci_mi,
        u.organizasyon_id,
        p.paket_id,
        p.ad                                         AS paket,
        a.odeme_periyodu,
        a.baslangic_tarihi,
        s.ad                                         AS sehir,
        ul.ulke_id,
        ul.ad                                        AS ulke,
        ul.bolge,
        CAST(ROUND(
            CASE WHEN a.odeme_periyodu = 'yillik' THEN p.yillik_ucret / 12.0
                 ELSE p.aylik_ucret END
          * CASE WHEN u.ogrenci_mi = 1 AND p.ad IN (N'Plus', N'Pro') THEN 0.60 ELSE 1 END
        , 2) AS DECIMAL(10,2))                       AS aylik_gelir_katkisi
FROM    abonelik a
JOIN    kullanici u  ON u.kullanici_id = a.kullanici_id
JOIN    paket p      ON p.paket_id     = a.paket_id
JOIN    sehir s      ON s.sehir_id     = u.sehir_id
JOIN    ulke ul      ON ul.ulke_id     = s.ulke_id
WHERE   a.durum = 'aktif';
GO

-- ---------------------------------------------------------------------
-- VIEW 2: v_aylik_gelir
-- Amaç : Ay bazında tahsil edilen gelir, iade edilen tutar ve başarılı /
--        başarısız ödeme sayıları (gelir trendi ve ödeme hatası oranı için).
-- ---------------------------------------------------------------------
CREATE OR ALTER VIEW v_aylik_gelir AS
SELECT  DATEFROMPARTS(YEAR(odeme_tarihi), MONTH(odeme_tarihi), 1)       AS ay,
        SUM(CASE WHEN durum = 'basarili'  THEN tutar ELSE 0 END)         AS gelir,
        SUM(CASE WHEN durum = 'iade'      THEN tutar ELSE 0 END)         AS iade_tutari,
        SUM(CASE WHEN durum = 'basarili'  THEN 1 ELSE 0 END)             AS basarili_odeme,
        SUM(CASE WHEN durum = 'basarisiz' THEN 1 ELSE 0 END)             AS basarisiz_odeme
FROM    odeme
GROUP BY DATEFROMPARTS(YEAR(odeme_tarihi), MONTH(odeme_tarihi), 1);
GO

-- ---------------------------------------------------------------------
-- VIEW 3: v_kullanici_aylik_kullanim
-- Amaç : Her kullanıcının her aydaki toplam isteği, token kullanımı ve
--        şirkete tahmini model maliyeti (USD). Kota ve sapma analizlerinin temeli.
-- ---------------------------------------------------------------------
CREATE OR ALTER VIEW v_kullanici_aylik_kullanim AS
SELECT  k.kullanici_id,
        DATEFROMPARTS(YEAR(k.tarih), MONTH(k.tarih), 1)                  AS ay,
        SUM(k.istek_sayisi)                                              AS istek,
        SUM(k.girdi_token + k.cikti_token)                               AS toplam_token,
        COUNT(DISTINCT k.tarih)                                          AS aktif_gun,
        CAST(SUM(k.girdi_token * m.girdi_maliyet_milyon
               + k.cikti_token * m.cikti_maliyet_milyon) / 1000000.0 AS DECIMAL(12,4)) AS maliyet_usd
FROM    kullanim_kaydi k
JOIN    ai_model m ON m.model_id = k.model_id
GROUP BY k.kullanici_id, DATEFROMPARTS(YEAR(k.tarih), MONTH(k.tarih), 1);
GO

-- ======================================================================
--  4. ANALİZ VE RAPORLAMA SORGULARI (SELECT)
-- ======================================================================

-- ----------------------------------------------------------------------
-- Sorgu 1: Paketlere göre aktif abone sayısı ve aylık gelir (MRR)
-- Amaç      : Hangi paketin kaç aktif abonesi olduğunu ve aylık tekrarlayan gelire katkısını gösterir.
-- Teknikler : GROUP BY, ORDER BY, COUNT, SUM, AVG, VIEW
-- ----------------------------------------------------------------------
SELECT  paket,
        COUNT(*)                                              AS aktif_abone,
        SUM(aylik_gelir_katkisi)                              AS aylik_tekrarlayan_gelir,
        CAST(AVG(aylik_gelir_katkisi) AS DECIMAL(10,2))       AS abone_basi_ortalama_gelir
FROM    v_aktif_abonelikler
GROUP BY paket
ORDER BY aylik_tekrarlayan_gelir DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 2: Aylık gelir ve bir önceki aya göre değişim oranı   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Gelirin ay ay nasıl değiştiğini ve aylık büyüme yüzdesini hesaplar.
-- Teknikler : WHERE, BETWEEN, ORDER BY, CASE WHEN, VIEW, WINDOW (LAG)
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @baslangic DATE = '2025-07-01';
DECLARE @bitis DATE = '2026-11-30';
SELECT  CONVERT(CHAR(7), ay, 120)                                AS ay,
        gelir,
        LAG(gelir) OVER (ORDER BY ay)                            AS onceki_ay_gelir,
        CASE WHEN LAG(gelir) OVER (ORDER BY ay) > 0
             THEN CAST(100.0 * (gelir - LAG(gelir) OVER (ORDER BY ay))
                       / LAG(gelir) OVER (ORDER BY ay) AS DECIMAL(8,1))
        END                                                      AS degisim_yuzde,
        basarisiz_odeme
FROM    v_aylik_gelir
WHERE   ay BETWEEN @baslangic AND @bitis
ORDER BY ay;
GO

-- ----------------------------------------------------------------------
-- Sorgu 3: Belirli dönemde en çok token harcayan ilk 10 kullanıcı   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Seçilen tarih aralığında platformu en yoğun kullanan 10 kullanıcıyı ve paketlerini listeler.
-- Teknikler : 3+ TABLO JOIN, INNER JOIN, WHERE, BETWEEN, GROUP BY, ORDER BY, SUM, TOP
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @baslangic DATE = '2026-11-01';
DECLARE @bitis DATE = '2026-11-30';
SELECT  TOP (10)
        u.kullanici_id,
        CONCAT(u.ad, N' ', u.soyad)               AS kullanici,
        p.ad                                      AS guncel_paket,
        SUM(k.istek_sayisi)                       AS istek,
        SUM(k.girdi_token + k.cikti_token)        AS toplam_token
FROM    kullanim_kaydi k
JOIN    kullanici u ON u.kullanici_id = k.kullanici_id
JOIN    abonelik a  ON a.kullanici_id = u.kullanici_id AND a.durum = 'aktif'
JOIN    paket p     ON p.paket_id     = a.paket_id
WHERE   k.tarih BETWEEN @baslangic AND @bitis
GROUP BY u.kullanici_id, u.ad, u.soyad, p.ad
ORDER BY toplam_token DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 4: Kayıt olup uygulamayı hiç kullanmamış kullanıcılar   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Hiç kullanım kaydı olmayan (aktivasyonu gerçekleşmemiş) kullanıcıları bulur.
-- Teknikler : LEFT JOIN, WHERE, ORDER BY
-- ----------------------------------------------------------------------
SELECT  u.kullanici_id,
        CONCAT(u.ad, N' ', u.soyad)   AS kullanici,
        u.eposta,
        u.kayit_tarihi,
        u.hesap_durumu
FROM    kullanici u
LEFT JOIN kullanim_kaydi k ON k.kullanici_id = u.kullanici_id
WHERE   k.kayit_id IS NULL
ORDER BY u.kayit_tarihi DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 5: Hiçbir pakette sunulmayan özellikler
-- Amaç      : Tanımlanmış ama henüz hiçbir pakete eklenmemiş özellikleri gösterir.
-- Teknikler : LEFT JOIN, WHERE
-- ----------------------------------------------------------------------
SELECT  o.ozellik_id, o.ad, o.aciklama
FROM    ozellik o
LEFT JOIN paket_ozellik po ON po.ozellik_id = o.ozellik_id
WHERE   po.paket_id IS NULL;
GO

-- ----------------------------------------------------------------------
-- Sorgu 6: Kendi paketinin ortalamasının üzerinde token harcayan kullanıcılar   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Seçilen ayda, aynı paketteki kullanıcıların ortalamasının belirtilen katından fazla token harcayanları bulur.
-- Teknikler : CORRELATED SUBQUERY, INNER JOIN, WHERE, ORDER BY, AVG, SUBQUERY, VIEW, CTE (WITH)
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @ay DATE = '2026-11-01';
DECLARE @kat DECIMAL(18,4) = 2;
WITH ay_kullanim AS (
    SELECT  v.kullanici_id, aa.kullanici, aa.paket_id, aa.paket, v.toplam_token
    FROM    v_kullanici_aylik_kullanim v
    JOIN    v_aktif_abonelikler aa ON aa.kullanici_id = v.kullanici_id
    WHERE   v.ay = @ay
)
SELECT  d.kullanici_id,
        d.kullanici,
        d.paket,
        d.toplam_token
FROM    ay_kullanim d
WHERE   d.toplam_token > @kat * (
            SELECT AVG(CAST(i.toplam_token AS DECIMAL(18,2)))
            FROM   ay_kullanim i
            WHERE  i.paket_id = d.paket_id          -- dış sorgudaki satırın paketine bağlı
        )
ORDER BY d.paket_id, d.toplam_token DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 7: Her pakette en çok kullanılan yapay zekâ modeli   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Aktif aboneler arasında her paket için en fazla istek alan modeli bulur.
-- Teknikler : CORRELATED SUBQUERY, 3+ TABLO JOIN, INNER JOIN, WHERE, GROUP BY, ORDER BY, SUM, MAX, SUBQUERY, CTE (WITH)
-- ----------------------------------------------------------------------
WITH paket_model_kullanim AS (
    SELECT  p.paket_id, p.ad AS paket, m.ad AS model, SUM(k.istek_sayisi) AS istek
    FROM    kullanim_kaydi k
    JOIN    abonelik a ON a.kullanici_id = k.kullanici_id AND a.durum = 'aktif'
    JOIN    paket p    ON p.paket_id = a.paket_id
    JOIN    ai_model m ON m.model_id = k.model_id
    GROUP BY p.paket_id, p.ad, m.ad
)
SELECT  d.paket,
        d.model AS en_cok_kullanilan_model,
        d.istek
FROM    paket_model_kullanim d
WHERE   d.istek = (SELECT MAX(i.istek) FROM paket_model_kullanim i
                   WHERE i.paket_id = d.paket_id)   -- dış sorgudaki pakete bağlı
ORDER BY d.paket_id;
GO

-- ----------------------------------------------------------------------
-- Sorgu 8: İptal nedenlerinin dağılımı ve yüzdesi   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Abonelerin neden ayrıldığını ve her nedenin toplam iptaller içindeki payını gösterir.
-- Teknikler : INNER JOIN, GROUP BY, ORDER BY, COUNT, SUBQUERY
-- ----------------------------------------------------------------------
SELECT  n.ad                               AS iptal_nedeni,
        COUNT(*)                           AS iptal_sayisi,
        CAST(100.0 * COUNT(*) / (SELECT COUNT(*) FROM iptal_kaydi) AS DECIMAL(5,1)) AS yuzde
FROM    iptal_kaydi i
JOIN    iptal_nedeni n ON n.neden_id = i.neden_id
GROUP BY n.ad
ORDER BY iptal_sayisi DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 9: Fiyat artışı öncesi ve sonrası iptal karşılaştırması   [İLERİ DÜZEY ANALİZ]
-- Amaç      : 01.07.2026 fiyat artışından önceki ve sonraki 3 aylık dönemde paket bazında iptalleri karşılaştırır.
-- Teknikler : INNER JOIN, WHERE, BETWEEN, IN, GROUP BY, ORDER BY, SUM, CASE WHEN
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @artis_tarihi DATE = '2026-07-01';
SELECT  p.ad AS paket,
        SUM(CASE WHEN i.iptal_tarihi <  @artis_tarihi THEN 1 ELSE 0 END) AS artis_oncesi_3_ay,
        SUM(CASE WHEN i.iptal_tarihi >= @artis_tarihi THEN 1 ELSE 0 END) AS artis_sonrasi_3_ay
FROM    iptal_kaydi i
JOIN    abonelik a ON a.abonelik_id = i.abonelik_id
JOIN    paket p    ON p.paket_id    = a.paket_id
WHERE   i.iptal_tarihi BETWEEN DATEADD(MONTH, -3, @artis_tarihi)
                           AND DATEADD(DAY, -1, DATEADD(MONTH, 3, @artis_tarihi))
  AND   p.ad IN (N'Plus', N'Pro', N'Ekip')
GROUP BY p.ad
ORDER BY p.ad;
GO

-- ----------------------------------------------------------------------
-- Sorgu 10: Ülke ve bölgeye göre ücretli abone oranı   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Her ülkede aktif abonelerin yüzde kaçının ücretli pakette olduğunu karşılaştırır (bölgesel performans).
-- Teknikler : 3+ TABLO JOIN, INNER JOIN, WHERE, GROUP BY, HAVING, ORDER BY, COUNT, SUM, CASE WHEN
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @min_abone DECIMAL(18,4) = 20;
SELECT  ul.bolge,
        ul.ad                                                        AS ulke,
        COUNT(*)                                                     AS aktif_abone,
        SUM(CASE WHEN p.aylik_ucret > 0 THEN 1 ELSE 0 END)           AS ucretli_abone,
        CAST(100.0 * SUM(CASE WHEN p.aylik_ucret > 0 THEN 1 ELSE 0 END) / COUNT(*) AS DECIMAL(5,1)) AS ucretli_orani
FROM    abonelik a
JOIN    paket p     ON p.paket_id     = a.paket_id
JOIN    kullanici u ON u.kullanici_id = a.kullanici_id
JOIN    sehir s     ON s.sehir_id     = u.sehir_id
JOIN    ulke ul     ON ul.ulke_id     = s.ulke_id
WHERE   a.durum = 'aktif'
GROUP BY ul.bolge, ul.ad
HAVING  COUNT(*) >= @min_abone
ORDER BY ucretli_orani DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 11: Aylık token kotasının belirli yüzdesini aşan kullanıcılar   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Seçilen ayda kotasının eşik değerini aşan kullanıcıları bulur (yükseltme teklifi için aday liste).
-- Teknikler : INNER JOIN, WHERE, IN, ORDER BY, SUBQUERY, VIEW
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @ay DATE = '2026-11-01';
DECLARE @esik DECIMAL(18,4) = 90;
SELECT  aa.kullanici_id,
        aa.kullanici,
        aa.paket,
        v.toplam_token,
        p.aylik_token_kotasi,
        CAST(100.0 * v.toplam_token / p.aylik_token_kotasi AS DECIMAL(6,1)) AS kota_kullanim_yuzde
FROM    v_kullanici_aylik_kullanim v
JOIN    v_aktif_abonelikler aa ON aa.kullanici_id = v.kullanici_id
JOIN    paket p                ON p.paket_id      = aa.paket_id
WHERE   v.ay = @ay
  AND   aa.baslangic_tarihi <= @ay
  AND   aa.abonelik_id NOT IN (SELECT abonelik_id FROM paket_degisikligi
                               WHERE degisiklik_tarihi >= @ay)   -- ay içinde paketi değişmemiş olsun
  AND   v.toplam_token >= p.aylik_token_kotasi * @esik / 100.0
ORDER BY kota_kullanim_yuzde DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 12: Ücretsizden ücretli pakete geçiş süresi
-- Amaç      : Kullanıcıların kayıttan sonra ortalama kaç günde ücretli pakete geçtiğini hedef pakete göre hesaplar.
-- Teknikler : 3+ TABLO JOIN, INNER JOIN, WHERE, GROUP BY, ORDER BY, COUNT, AVG, MIN, MAX
-- ----------------------------------------------------------------------
SELECT  yeni.ad                                                       AS gecilen_paket,
        COUNT(*)                                                      AS gecis_sayisi,
        CAST(AVG(1.0 * DATEDIFF(DAY, u.kayit_tarihi, pd.degisiklik_tarihi)) AS DECIMAL(8,1)) AS ortalama_gun,
        MIN(DATEDIFF(DAY, u.kayit_tarihi, pd.degisiklik_tarihi))      AS en_hizli_gun,
        MAX(DATEDIFF(DAY, u.kayit_tarihi, pd.degisiklik_tarihi))      AS en_gec_gun
FROM    paket_degisikligi pd
JOIN    abonelik a    ON a.abonelik_id    = pd.abonelik_id
JOIN    kullanici u   ON u.kullanici_id   = a.kullanici_id
JOIN    paket eski    ON eski.paket_id    = pd.eski_paket_id
JOIN    paket yeni    ON yeni.paket_id    = pd.yeni_paket_id
WHERE   eski.ad = N'Ücretsiz'
GROUP BY yeni.ad
ORDER BY gecis_sayisi DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 13: Paket bazında ödeme istatistikleri
-- Amaç      : Her paket için başarılı ödemelerin sayısını, toplamını, en düşük, en yüksek ve ortalama tutarını verir.
-- Teknikler : 3+ TABLO JOIN, INNER JOIN, WHERE, GROUP BY, ORDER BY, COUNT, SUM, AVG, MIN, MAX
-- ----------------------------------------------------------------------
SELECT  p.ad              AS paket,
        COUNT(*)          AS odeme_sayisi,
        SUM(o.tutar)      AS toplam_tahsilat,
        MIN(o.tutar)      AS en_dusuk,
        MAX(o.tutar)      AS en_yuksek,
        CAST(AVG(o.tutar) AS DECIMAL(10,2)) AS ortalama
FROM    odeme o
JOIN    abonelik a ON a.abonelik_id = o.abonelik_id
JOIN    paket p    ON p.paket_id    = a.paket_id
WHERE   o.durum = 'basarili'
GROUP BY p.ad
ORDER BY toplam_tahsilat DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 14: Öğrenci ve diğer kullanıcılarda iptal (churn) oranı   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Ücretli abonelikler içinde iptal edilenlerin oranını öğrenci / öğrenci olmayan olarak karşılaştırır.
-- Teknikler : INNER JOIN, WHERE, IN, GROUP BY, COUNT, SUM, CASE WHEN
-- ----------------------------------------------------------------------
SELECT  CASE WHEN u.ogrenci_mi = 1 THEN N'Öğrenci' ELSE N'Öğrenci değil' END  AS kullanici_tipi,
        COUNT(*)                                                       AS ucretli_abonelik,
        SUM(CASE WHEN a.durum = 'iptal' THEN 1 ELSE 0 END)             AS iptal_edilen,
        CAST(100.0 * SUM(CASE WHEN a.durum = 'iptal' THEN 1 ELSE 0 END) / COUNT(*) AS DECIMAL(5,1)) AS iptal_orani
FROM    abonelik a
JOIN    kullanici u ON u.kullanici_id = a.kullanici_id
JOIN    paket p     ON p.paket_id     = a.paket_id
WHERE   p.ad IN (N'Plus', N'Pro')
GROUP BY u.ogrenci_mi;
GO

-- ----------------------------------------------------------------------
-- Sorgu 15: Birden fazla başarısız ödemesi olan kullanıcılar
-- Amaç      : Ödeme sorunu yaşayan, ödeme hatırlatması veya destek ile aranması gereken kullanıcıları listeler.
-- Teknikler : 3+ TABLO JOIN, INNER JOIN, WHERE, GROUP BY, HAVING, ORDER BY, COUNT, MAX
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @min_hata DECIMAL(18,4) = 2;
SELECT  u.kullanici_id,
        CONCAT(u.ad, N' ', u.soyad) AS kullanici,
        y.ad                        AS odeme_yontemi,
        COUNT(*)                    AS basarisiz_odeme,
        MAX(o.odeme_tarihi)         AS son_hata_tarihi
FROM    odeme o
JOIN    abonelik a      ON a.abonelik_id  = o.abonelik_id
JOIN    kullanici u     ON u.kullanici_id = a.kullanici_id
JOIN    odeme_yontemi y ON y.yontem_id    = o.yontem_id
WHERE   o.durum = 'basarisiz'
GROUP BY u.kullanici_id, u.ad, u.soyad, y.ad
HAVING  COUNT(*) >= @min_hata
ORDER BY basarisiz_odeme DESC, son_hata_tarihi DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 16: Destek taleplerinde kategoriye göre ortalama çözüm süresi
-- Amaç      : Çözülmüş taleplerin kategori ve önceliğe göre ortalama kaç saatte kapandığını gösterir.
-- Teknikler : WHERE, IN, GROUP BY, ORDER BY, COUNT, AVG
-- ----------------------------------------------------------------------
SELECT  kategori,
        oncelik,
        COUNT(*)  AS cozulen_talep,
        CAST(AVG(DATEDIFF(MINUTE, olusturma_tarihi, kapanis_tarihi) / 60.0) AS DECIMAL(8,1)) AS ort_cozum_saat
FROM    destek_talebi
WHERE   durum = 'cozuldu'
  AND   oncelik IN ('yuksek', 'normal', 'dusuk')
GROUP BY kategori, oncelik
ORDER BY kategori, ort_cozum_saat;
GO

-- ----------------------------------------------------------------------
-- Sorgu 17: İsim veya e-posta ile kullanıcı arama
-- Amaç      : Girilen anahtar kelimeyi ad, soyad veya e-postada arar (büyük/küçük harf duyarsız).
-- Teknikler : INNER JOIN, LEFT JOIN, WHERE, LIKE, ORDER BY, VIEW
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @anahtar NVARCHAR(200) = N'yilmaz';
SELECT  u.kullanici_id,
        u.ad, u.soyad, u.eposta,
        s.ad   AS sehir,
        aa.paket
FROM    kullanici u
JOIN    sehir s ON s.sehir_id = u.sehir_id
LEFT JOIN v_aktif_abonelikler aa ON aa.kullanici_id = u.kullanici_id
WHERE   u.ad     LIKE N'%' + @anahtar + N'%'
   OR   u.soyad  LIKE N'%' + @anahtar + N'%'
   OR   u.eposta LIKE N'%' + @anahtar + N'%'
ORDER BY u.soyad, u.ad;
GO

-- ----------------------------------------------------------------------
-- Sorgu 18: Seçilen ülkelerdeki Pro aboneler
-- Amaç      : Belirli ülkelerdeki aktif Pro abonelerini şehirleriyle listeler (bölgesel kampanya hedefleme).
-- Teknikler : INNER JOIN, WHERE, IN, ORDER BY, SUBQUERY, VIEW
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @ulkeler NVARCHAR(200) = N'DE,NL,GB';
SELECT  aa.kullanici,
        aa.sehir,
        aa.ulke,
        aa.baslangic_tarihi,
        aa.aylik_gelir_katkisi
FROM    v_aktif_abonelikler aa
JOIN    ulke ul ON ul.ulke_id = aa.ulke_id
WHERE   aa.paket = N'Pro'
  AND   ul.iso_kod IN (SELECT LTRIM(RTRIM(value)) FROM STRING_SPLIT(UPPER(@ulkeler), ','))
ORDER BY aa.ulke, aa.sehir;
GO

-- ----------------------------------------------------------------------
-- Sorgu 19: Ekip paketini kullanan şirketler ve koltuk sayıları
-- Amaç      : Kurumların aktif kullanıcı sayısını ve aylık gelir katkısını gösterir; belirli büyüklüğün üstündekileri listeler.
-- Teknikler : INNER JOIN, LEFT JOIN, GROUP BY, HAVING, ORDER BY, COUNT, SUM, VIEW
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @min_koltuk DECIMAL(18,4) = 5;
SELECT  o.ad                                     AS sirket,
        o.sektor,
        s.ad                                     AS sehir,
        COUNT(aa.abonelik_id)                    AS aktif_koltuk,
        COALESCE(SUM(aa.aylik_gelir_katkisi), 0) AS aylik_gelir
FROM    organizasyon o
JOIN    sehir s ON s.sehir_id = o.sehir_id
LEFT JOIN v_aktif_abonelikler aa ON aa.organizasyon_id = o.organizasyon_id AND aa.paket = N'Ekip'
GROUP BY o.organizasyon_id, o.ad, o.sektor, s.ad
HAVING  COUNT(aa.abonelik_id) >= @min_koltuk
ORDER BY aktif_koltuk DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 20: Ücretli abonesi bulunan ülkeler ve şehirler
-- Amaç      : En az bir aktif ücretli abonenin bulunduğu farklı ülke-şehir çiftlerini listeler.
-- Teknikler : INNER JOIN, WHERE, IN, DISTINCT, ORDER BY, SUBQUERY
-- ----------------------------------------------------------------------
SELECT  DISTINCT ul.ad AS ulke, s.ad AS sehir
FROM    kullanici u
JOIN    sehir s  ON s.sehir_id = u.sehir_id
JOIN    ulke ul  ON ul.ulke_id = s.ulke_id
WHERE   u.kullanici_id IN (SELECT a.kullanici_id
                           FROM   abonelik a JOIN paket p ON p.paket_id = a.paket_id
                           WHERE  a.durum = 'aktif' AND p.aylik_ucret > 0)
ORDER BY ulke, sehir;
GO

-- ----------------------------------------------------------------------
-- Sorgu 21: Aylık aktif kullanıcı sayısı (MAU)
-- Amaç      : Her ay en az bir kez uygulamayı kullanan farklı kullanıcı sayısını ve kullanım hacmini gösterir.
-- Teknikler : WHERE, BETWEEN, DISTINCT, GROUP BY, ORDER BY, COUNT, SUM
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @baslangic DATE = '2025-01-01';
DECLARE @bitis DATE = '2026-11-30';
SELECT  CONVERT(CHAR(7), tarih, 120)      AS ay,
        COUNT(DISTINCT kullanici_id)      AS aylik_aktif_kullanici,
        SUM(istek_sayisi)                 AS toplam_istek
FROM    kullanim_kaydi
WHERE   tarih BETWEEN @baslangic AND @bitis
GROUP BY CONVERT(CHAR(7), tarih, 120)
ORDER BY ay;
GO

-- ----------------------------------------------------------------------
-- Sorgu 22: Coder ve Vision kullanıp Ultra'yı hiç denememiş kullanıcılar   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Bir koşulu sağlayıp diğerini sağlamayan kayıtlar: gelişmiş modellere ilgili ama Ultra'yı denememiş aday kullanıcılar.
-- Teknikler : INNER JOIN, WHERE, IN, DISTINCT, ORDER BY, SUBQUERY, VIEW
-- ----------------------------------------------------------------------
SELECT  DISTINCT u.kullanici_id, CONCAT(u.ad, N' ', u.soyad) AS kullanici, aa.paket
FROM    kullanici u
JOIN    v_aktif_abonelikler aa ON aa.kullanici_id = u.kullanici_id
WHERE   u.kullanici_id IN (SELECT k.kullanici_id FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id
                           WHERE m.ad = N'Solea Coder')
  AND   u.kullanici_id IN (SELECT k.kullanici_id FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id
                           WHERE m.ad = N'Solea Vision')
  AND   u.kullanici_id NOT IN (SELECT k.kullanici_id FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id
                               WHERE m.ad = N'Solea Ultra')
ORDER BY aa.paket, kullanici;
GO

-- ----------------------------------------------------------------------
-- Sorgu 23: Aynı gün en sık birlikte kullanılan model çiftleri   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Kullanıcıların aynı gün içinde hangi modelleri birlikte kullandığını bulur (paket tasarımı için).
-- Teknikler : 3+ TABLO JOIN, INNER JOIN, GROUP BY, ORDER BY, COUNT, TOP
-- ----------------------------------------------------------------------
SELECT  TOP (10)
        m1.ad  AS model_1,
        m2.ad  AS model_2,
        COUNT(*) AS birlikte_kullanim_gunu
FROM    kullanim_kaydi a
JOIN    kullanim_kaydi b ON b.kullanici_id = a.kullanici_id
                        AND b.tarih        = a.tarih
                        AND b.model_id     > a.model_id
JOIN    ai_model m1 ON m1.model_id = a.model_id
JOIN    ai_model m2 ON m2.model_id = b.model_id
GROUP BY m1.ad, m2.ad
ORDER BY birlikte_kullanim_gunu DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 24: Her pakette son 30 günün en yoğun ilk 3 kullanıcısı   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Paket bazında sıralama yaparak her paketin en çok token harcayan 3 kullanıcısını gösterir.
-- Teknikler : INNER JOIN, WHERE, BETWEEN, GROUP BY, ORDER BY, SUM, SUBQUERY, VIEW, WINDOW (ROW_NUMBER)
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @bitis DATE = '2026-12-10';
SELECT  paket, sira, kullanici, toplam_token
FROM (
    SELECT  aa.paket,
            aa.paket_id,
            aa.kullanici,
            SUM(k.girdi_token + k.cikti_token) AS toplam_token,
            ROW_NUMBER() OVER (PARTITION BY aa.paket_id
                               ORDER BY SUM(k.girdi_token + k.cikti_token) DESC) AS sira
    FROM    kullanim_kaydi k
    JOIN    v_aktif_abonelikler aa ON aa.kullanici_id = k.kullanici_id
    WHERE   k.tarih BETWEEN DATEADD(DAY, -29, @bitis) AND @bitis
      AND   k.tarih >= aa.baslangic_tarihi        -- yalnızca güncel abonelik dönemindeki kullanım
    GROUP BY aa.paket, aa.paket_id, aa.kullanici
) siralama
WHERE   sira <= 3
ORDER BY paket_id, sira;
GO

-- ----------------------------------------------------------------------
-- Sorgu 25: Model bazında tahmini maliyet ve toplam içindeki payı   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Her modelin şirkete getirdiği tahmini altyapı maliyetini ve toplam maliyet içindeki yüzdesini hesaplar.
-- Teknikler : INNER JOIN, GROUP BY, ORDER BY, SUM, SUBQUERY
-- ----------------------------------------------------------------------
SELECT  m.ad AS model,
        m.tur,
        SUM(k.girdi_token + k.cikti_token)                                  AS toplam_token,
        CAST(SUM(k.girdi_token * m.girdi_maliyet_milyon
               + k.cikti_token * m.cikti_maliyet_milyon) / 1000000.0 AS DECIMAL(12,2))   AS maliyet_usd,
        CAST(100.0 * SUM(k.girdi_token * m.girdi_maliyet_milyon + k.cikti_token * m.cikti_maliyet_milyon)
              / (SELECT SUM(k2.girdi_token * m2.girdi_maliyet_milyon + k2.cikti_token * m2.cikti_maliyet_milyon)
                 FROM kullanim_kaydi k2 JOIN ai_model m2 ON m2.model_id = k2.model_id) AS DECIMAL(5,1)) AS maliyet_payi_yuzde
FROM    kullanim_kaydi k
JOIN    ai_model m ON m.model_id = k.model_id
GROUP BY m.ad, m.tur
ORDER BY maliyet_usd DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 26: Kullanımı geçmiş ortalamasından belirgin artan kullanıcılar   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Seçilen aydaki kullanımı, önceki 3 ayın ortalamasının belirtilen katını aşan kullanıcıları bulur.
-- Teknikler : INNER JOIN, WHERE, BETWEEN, GROUP BY, HAVING, ORDER BY, COUNT, AVG, VIEW, CTE (WITH)
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @ay DATE = '2026-11-01';
DECLARE @kat DECIMAL(18,4) = 2;
WITH gecmis AS (
    SELECT  kullanici_id, AVG(CAST(toplam_token AS DECIMAL(18,2))) AS ort_token
    FROM    v_kullanici_aylik_kullanim
    WHERE   ay BETWEEN DATEADD(MONTH, -3, @ay) AND DATEADD(MONTH, -1, @ay)
    GROUP BY kullanici_id
    HAVING  COUNT(*) = 3                       -- önceki 3 ayın hepsinde kullanım olsun
)
SELECT  v.kullanici_id,
        aa.kullanici,
        aa.paket,
        CAST(g.ort_token AS BIGINT)                         AS onceki_3_ay_ortalama,
        v.toplam_token                                      AS secilen_ay,
        CAST(v.toplam_token / g.ort_token AS DECIMAL(8,2))  AS artis_kati
FROM    v_kullanici_aylik_kullanim v
JOIN    gecmis g ON g.kullanici_id = v.kullanici_id
JOIN    v_aktif_abonelikler aa ON aa.kullanici_id = v.kullanici_id
WHERE   v.ay = @ay
  AND   v.toplam_token > @kat * g.ort_token
ORDER BY artis_kati DESC;
GO

-- ----------------------------------------------------------------------
-- Sorgu 27: Kayıt ayına göre 3. ay tutundurma oranı (kohort analizi)   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Her ay kayıt olan kullanıcıların yüzde kaçının 3 ay sonra hâlâ uygulamayı kullandığını gösterir.
-- Teknikler : LEFT JOIN, WHERE, BETWEEN, DISTINCT, GROUP BY, ORDER BY, COUNT
-- ----------------------------------------------------------------------
-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)
DECLARE @baslangic DATE = '2025-01-01';
DECLARE @bitis DATE = '2026-08-31';
SELECT  CONVERT(CHAR(7), u.kayit_tarihi, 120)                           AS kayit_ayi,
        COUNT(DISTINCT u.kullanici_id)                                  AS yeni_kullanici,
        COUNT(DISTINCT k.kullanici_id)                                  AS ucuncu_ayda_aktif,
        CAST(100.0 * COUNT(DISTINCT k.kullanici_id) / COUNT(DISTINCT u.kullanici_id) AS DECIMAL(5,1)) AS tutundurma_yuzde
FROM    kullanici u
LEFT JOIN kullanim_kaydi k
       ON k.kullanici_id = u.kullanici_id
      AND k.tarih >= DATEADD(MONTH, 3, DATEFROMPARTS(YEAR(u.kayit_tarihi), MONTH(u.kayit_tarihi), 1))
      AND k.tarih <  DATEADD(MONTH, 4, DATEFROMPARTS(YEAR(u.kayit_tarihi), MONTH(u.kayit_tarihi), 1))
WHERE   u.kayit_tarihi BETWEEN @baslangic AND @bitis
GROUP BY CONVERT(CHAR(7), u.kayit_tarihi, 120)
ORDER BY kayit_ayi;
GO

-- ----------------------------------------------------------------------
-- Sorgu 28: Paketlerin özellik ve model listesi
-- Amaç      : Her paketin fiyatını, kotasını, içerdiği özellikleri ve erişilebilen modelleri tek tabloda gösterir.
-- Teknikler : 3+ TABLO JOIN, INNER JOIN, LEFT JOIN, WHERE, GROUP BY, ORDER BY, COUNT, CASE WHEN, SUBQUERY
-- ----------------------------------------------------------------------
SELECT  p.ad AS paket,
        p.aylik_ucret,
        p.aylik_token_kotasi,
        CASE WHEN p.satista_mi = 1 THEN N'Satışta' ELSE N'Satıştan kalktı' END AS durum,
        COUNT(po.ozellik_id)                                                 AS ozellik_sayisi,
        STRING_AGG(o.ad, N', ') WITHIN GROUP (ORDER BY o.ozellik_id)         AS ozellikler,
        (SELECT STRING_AGG(m.ad, N', ') WITHIN GROUP (ORDER BY m.model_id)
         FROM paket_model pm JOIN ai_model m ON m.model_id = pm.model_id
         WHERE pm.paket_id = p.paket_id)                                     AS modeller
FROM    paket p
LEFT JOIN paket_ozellik po ON po.paket_id  = p.paket_id
LEFT JOIN ozellik o        ON o.ozellik_id = po.ozellik_id
GROUP BY p.paket_id, p.ad, p.aylik_ucret, p.aylik_token_kotasi, p.satista_mi, p.seviye
ORDER BY p.seviye;
GO

-- ----------------------------------------------------------------------
-- Sorgu 29: Olası mükerrer kullanıcılar (aynı ad-soyad ve şehir)   [İLERİ DÜZEY ANALİZ]
-- Amaç      : Aynı ad, soyad ve şehre sahip birden fazla hesabı tespit eder (tekrarlanan kayıt kontrolü).
-- Teknikler : INNER JOIN, GROUP BY, HAVING, ORDER BY, COUNT
-- ----------------------------------------------------------------------
SELECT  u.ad, u.soyad, s.ad AS sehir,
        COUNT(*)                         AS hesap_sayisi,
        STRING_AGG(u.eposta, N', ')      AS e_postalar
FROM    kullanici u
JOIN    sehir s ON s.sehir_id = u.sehir_id
GROUP BY u.ad, u.soyad, s.ad
HAVING  COUNT(*) > 1
ORDER BY hesap_sayisi DESC, u.soyad;
GO

-- ----------------------------------------------------------------------
-- Sorgu 30: Veri aktarım geçmişi ve reddedilen kayıtlar
-- Amaç      : Hangi kaynaktan ne zaman kaç kayıt aktarıldığını ve temizlemede reddedilen kayıtları gösterir.
-- Teknikler : WHERE, ORDER BY, CASE WHEN
-- ----------------------------------------------------------------------
SELECT  hedef_tablo,
        kaynak_dosya,
        CONVERT(CHAR(16), aktarim_zamani, 120) AS aktarim_zamani,
        okunan_kayit,
        eklenen_kayit,
        reddedilen_kayit,
        CASE WHEN reddedilen_kayit = 0 THEN N'Temiz' ELSE notlar END AS durum
FROM    veri_aktarimi
WHERE   okunan_kayit > 0
ORDER BY reddedilen_kayit DESC, hedef_tablo;
GO

-- ======================================================================
--  5. VERİ EKLEME, GÜNCELLEME VE SİLME (INSERT / UPDATE / DELETE)
-- ======================================================================
-- Uygulamanın yönetim ekranlarında çalışan komutlar. Örnek değerlerle denenir ve
-- verinin kalıcı olarak değişmemesi için bölüm sonunda ROLLBACK ile geri alınır.

BEGIN TRANSACTION;
GO

-- I1 | INSERT | Yeni kullanıcı kaydı  (Ekran: Kullanıcılar)
DECLARE @ad NVARCHAR(200) = N'Ece Güneş';
DECLARE @soyad NVARCHAR(200) = N'Dağ';
DECLARE @eposta NVARCHAR(200) = N'ece.dag@example.com';
DECLARE @sehir_id INT = 1;
DECLARE @organizasyon_id INT = NULL;
DECLARE @ogrenci_mi BIT = 1;
INSERT INTO kullanici (ad, soyad, eposta, sehir_id, organizasyon_id, ogrenci_mi)
OUTPUT INSERTED.kullanici_id
VALUES (@ad, @soyad, LOWER(TRIM(@eposta)), @sehir_id, @organizasyon_id, @ogrenci_mi);
GO

-- I2 | INSERT | Kullanıcıya yeni abonelik başlatma  (Ekran: Abonelikler)
DECLARE @kullanici_id INT = (SELECT MIN(u.kullanici_id) FROM kullanici u WHERE u.hesap_durumu = 'aktif' AND NOT EXISTS (SELECT 1 FROM abonelik a WHERE a.kullanici_id = u.kullanici_id AND a.durum = 'aktif'));
DECLARE @paket_id INT = 3;
DECLARE @odeme_periyodu NVARCHAR(200) = N'aylik';
DECLARE @baslangic_tarihi DATE = '2026-12-10';
INSERT INTO abonelik (kullanici_id, paket_id, odeme_periyodu, baslangic_tarihi)
OUTPUT INSERTED.abonelik_id
VALUES (@kullanici_id, @paket_id, @odeme_periyodu, @baslangic_tarihi);
GO

-- I3 | INSERT | Ödeme kaydı ekleme  (Ekran: Ödemeler)
DECLARE @abonelik_id INT = (SELECT MAX(abonelik_id) FROM abonelik);
DECLARE @yontem_id INT = 1;
DECLARE @tutar DECIMAL(10,2) = 239.4;
DECLARE @odeme_tarihi DATE = '2026-12-10';
DECLARE @donem_baslangic DATE = '2026-12-10';
DECLARE @donem_bitis DATE = '2027-01-10';
DECLARE @durum NVARCHAR(200) = N'basarili';
INSERT INTO odeme (abonelik_id, yontem_id, tutar, odeme_tarihi, donem_baslangic, donem_bitis, durum)
VALUES (@abonelik_id, @yontem_id, @tutar, @odeme_tarihi, @donem_baslangic, @donem_bitis, @durum);
GO

-- I4 | INSERT | Destek talebi oluşturma  (Ekran: Destek Talepleri)
DECLARE @kullanici_id INT = (SELECT MAX(kullanici_id) FROM kullanici);
DECLARE @kategori NVARCHAR(200) = N'odeme';
DECLARE @konu NVARCHAR(200) = N'Öğrenci indirimi uygulanmadı';
DECLARE @oncelik NVARCHAR(200) = N'yuksek';
INSERT INTO destek_talebi (kullanici_id, kategori, konu, oncelik)
VALUES (@kullanici_id, @kategori, @konu, @oncelik);
GO

-- I5 | INSERT | Pakete özellik ekleme  (Ekran: Paketler)
DECLARE @paket_id INT = 4;
DECLARE @ozellik_id INT = 14;
INSERT INTO paket_ozellik (paket_id, ozellik_id)
VALUES (@paket_id, @ozellik_id);
GO

-- U1 | UPDATE | Abonelik paketini yükseltme / düşürme  (Ekran: Abonelikler)
DECLARE @abonelik_id INT = (SELECT MAX(abonelik_id) FROM abonelik);
DECLARE @yeni_paket_id INT = 4;
DECLARE @tarih DATE = '2026-12-10';
-- Önce geçmiş kaydı tutulur, sonra güncel paket değiştirilir (aynı işlem/transaction içinde)
INSERT INTO paket_degisikligi (abonelik_id, eski_paket_id, yeni_paket_id, degisiklik_tarihi, degisiklik_tipi)
SELECT a.abonelik_id, a.paket_id, @yeni_paket_id, @tarih,
       CASE WHEN yeni.seviye > eski.seviye THEN 'yukseltme' ELSE 'dusurme' END
FROM   abonelik a JOIN paket eski ON eski.paket_id = a.paket_id
                  JOIN paket yeni ON yeni.paket_id = @yeni_paket_id
WHERE  a.abonelik_id = @abonelik_id AND a.durum = 'aktif';
UPDATE abonelik SET paket_id = @yeni_paket_id
WHERE  abonelik_id = @abonelik_id AND durum = 'aktif';
GO

-- U2 | UPDATE | Aboneliği iptal etme  (Ekran: Abonelikler)
DECLARE @abonelik_id INT = (SELECT MAX(abonelik_id) FROM abonelik);
DECLARE @tarih DATE = '2026-12-10';
DECLARE @neden_id INT = 1;
DECLARE @geri_bildirim NVARCHAR(200) = N'Deneme amaçlı iptal';
UPDATE abonelik
SET    durum = 'iptal', bitis_tarihi = @tarih, otomatik_yenileme = 0
WHERE  abonelik_id = @abonelik_id AND durum = 'aktif';
INSERT INTO iptal_kaydi (abonelik_id, neden_id, iptal_tarihi, geri_bildirim)
VALUES (@abonelik_id, @neden_id, @tarih, @geri_bildirim);
GO

-- U3 | UPDATE | Destek talebini çözüldü olarak kapatma  (Ekran: Destek Talepleri)
DECLARE @talep_id INT = (SELECT MAX(talep_id) FROM destek_talebi);
UPDATE destek_talebi
SET    durum = 'cozuldu', kapanis_tarihi = SYSDATETIME()
WHERE  talep_id = @talep_id AND durum <> 'cozuldu';
GO

-- U4 | UPDATE | Paket fiyatını güncelleme  (Ekran: Paketler)
DECLARE @paket_id INT = 3;
DECLARE @aylik_ucret INT = 429;
DECLARE @yillik_ucret INT = 4290;
UPDATE paket
SET    aylik_ucret = @aylik_ucret, yillik_ucret = @yillik_ucret
WHERE  paket_id = @paket_id;
GO

-- U5 | UPDATE | Kullanıcı hesabını askıya alma / aktifleştirme  (Ekran: Kullanıcılar)
DECLARE @kullanici_id INT = (SELECT MAX(kullanici_id) FROM kullanici);
DECLARE @hesap_durumu NVARCHAR(200) = N'askida';
UPDATE kullanici
SET    hesap_durumu = @hesap_durumu
WHERE  kullanici_id = @kullanici_id;
GO

-- D1 | DELETE | Paketten özellik kaldırma  (Ekran: Paketler)
DECLARE @paket_id INT = 4;
DECLARE @ozellik_id INT = 14;
DELETE FROM paket_ozellik
WHERE  paket_id = @paket_id AND ozellik_id = @ozellik_id;
GO

-- D2 | DELETE | Destek talebini silme  (Ekran: Destek Talepleri)
DECLARE @talep_id INT = (SELECT MAX(talep_id) FROM destek_talebi);
DELETE FROM destek_talebi
WHERE  talep_id = @talep_id;
GO

-- D3 | DELETE | Başarısız ödeme kaydını silme  (Ekran: Ödemeler)
DECLARE @odeme_id INT = (SELECT MAX(odeme_id) FROM odeme WHERE durum = 'basarisiz');
DELETE FROM odeme
WHERE  odeme_id = @odeme_id AND durum = 'basarisiz';
GO

-- D4 | DELETE | Belirli tarihten eski kullanım kayıtlarını arşivden silme  (Ekran: Kullanım)
DECLARE @kullanici_id INT = (SELECT MIN(kullanici_id) FROM kullanim_kaydi WHERE tarih < '2025-02-01');
DECLARE @tarih DATE = '2025-02-01';
DELETE FROM kullanim_kaydi
WHERE  kullanici_id = @kullanici_id AND tarih < @tarih;
GO

-- D5 | DELETE | Emekliye ayrılan modeli paketlerden kaldırma  (Ekran: Paketler)
DECLARE @model_id INT = 2;
DELETE FROM paket_model
WHERE  model_id = @model_id
  AND  model_id IN (SELECT model_id FROM ai_model WHERE aktif_mi = 0);
GO

-- D6 | DELETE | Kullanıcıyı silme  (Ekran: Kullanıcılar)
DECLARE @kullanici_id INT = (SELECT MAX(u.kullanici_id) FROM kullanici u WHERE NOT EXISTS (SELECT 1 FROM abonelik a WHERE a.kullanici_id = u.kullanici_id));
-- Aboneliği olan kullanıcı silinemez: abonelik.kullanici_id FK'si silmeye izin vermez (NO ACTION).
-- Veritabanı silmeyi reddeder, uygulama bunu anlaşılır bir mesajla gösterir (veri bütünlüğü).
DELETE FROM kullanici
WHERE  kullanici_id = @kullanici_id;
GO

ROLLBACK TRANSACTION;
GO

-- ======================================================================
--  6. VERİ TUTARLILIK KONTROLLERİ (tümü 0 dönmeli)
-- ======================================================================
-- SOLEA AI – Veri tutarlılık kontrolleri (tüm satırların 0 dönmesi beklenir)
SELECT N'iptal durumunda olup iptal kaydı olmayan' AS kontrol, COUNT(*) AS hatali_kayit FROM abonelik a LEFT JOIN iptal_kaydi i ON i.abonelik_id = a.abonelik_id WHERE a.durum = 'iptal' AND i.abonelik_id IS NULL
UNION ALL SELECT N'iptal kaydı olup durumu iptal olmayan', COUNT(*) FROM iptal_kaydi i JOIN abonelik a ON a.abonelik_id = i.abonelik_id WHERE a.durum <> 'iptal'
UNION ALL SELECT N'son değişiklik paketi güncel paketten farklı', COUNT(*) FROM abonelik a CROSS APPLY (SELECT TOP (1) yeni_paket_id FROM paket_degisikligi p WHERE p.abonelik_id = a.abonelik_id ORDER BY degisiklik_tarihi DESC, degisiklik_id DESC) s WHERE s.yeni_paket_id <> a.paket_id
UNION ALL SELECT N'kayıt tarihinden önce kullanım', COUNT(*) FROM kullanim_kaydi k JOIN kullanici u ON u.kullanici_id = k.kullanici_id WHERE k.tarih < u.kayit_tarihi
UNION ALL SELECT N'kapalı/askıda olup aktif aboneliği olan', COUNT(*) FROM kullanici u JOIN abonelik a ON a.kullanici_id = u.kullanici_id WHERE u.hesap_durumu <> 'aktif' AND a.durum = 'aktif'
UNION ALL SELECT N'ücretsiz pakete yapılan ödeme', COUNT(*) FROM odeme o JOIN abonelik a ON a.abonelik_id = o.abonelik_id WHERE a.paket_id = 1 AND NOT EXISTS (SELECT 1 FROM paket_degisikligi p WHERE p.abonelik_id = a.abonelik_id)
UNION ALL SELECT N'emekli modelin emeklilik sonrası kullanımı', COUNT(*) FROM kullanim_kaydi WHERE model_id = 2 AND tarih >= '2025-10-01'
UNION ALL SELECT N'yayın öncesi model kullanımı', COUNT(*) FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id WHERE k.tarih < m.yayin_tarihi
UNION ALL SELECT N'Ekip paketi olup kurumu olmayan', COUNT(*) FROM abonelik a JOIN kullanici u ON u.kullanici_id = a.kullanici_id WHERE a.paket_id = 5 AND u.organizasyon_id IS NULL
UNION ALL SELECT N'iptal tarihi abonelik başlangıcından önce', COUNT(*) FROM iptal_kaydi i JOIN abonelik a ON a.abonelik_id = i.abonelik_id WHERE i.iptal_tarihi < a.baslangic_tarihi;
GO
