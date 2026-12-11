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
