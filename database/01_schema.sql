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
