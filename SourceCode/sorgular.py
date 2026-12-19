"""
Solea AI – SQL sorgu kataloğu (Microsoft SQL Server / T-SQL)
=============================================================
Uygulamadaki "SQL Sorgulama ve Raporlama" ekranı, TumKodlar.sql dosyası ve
rapordaki sorgu tablosu bu TEK dosyadan beslenir. Bir sorguyu değiştirmek için
yalnızca burayı düzenlemek yeterlidir.

Her sorgu:
  no, ad, amac       : ekranda ve raporda görünen bilgiler
  teknikler          : kullanılan SQL teknikleri (SQL metninden otomatik çıkarılır, bkz. dosya sonu)
  ileri              : True ise "ileri düzey analiz problemi" sayılır
  parametreler       : kullanıcı girdileri (ad, etiket, tür, varsayılan)
  sql                : parametreli T-SQL. Parametreler @ad biçimindedir. Uygulama bunları
                       sürücüye ayrı değer olarak gönderir; kullanıcının yazdığı metin SQL'e
                       hiçbir zaman eklenmez (SQL injection yok). TumKodlar.sql dosyasında
                       her sorgunun önüne DECLARE @ad ... = varsayılan yazılır.
"""
import re

SELECT_SORGULARI = [
    # ------------------------------------------------------------------ 1
    dict(no=1, ad="Paketlere göre aktif abone sayısı ve aylık gelir (MRR)",
         amac="Hangi paketin kaç aktif abonesi olduğunu ve aylık tekrarlayan gelire katkısını gösterir.",
         teknikler=[], ileri=False, parametreler=[],
         sql="""
SELECT  paket,
        COUNT(*)                                              AS aktif_abone,
        SUM(aylik_gelir_katkisi)                              AS aylik_tekrarlayan_gelir,
        CAST(AVG(aylik_gelir_katkisi) AS DECIMAL(10,2))       AS abone_basi_ortalama_gelir
FROM    v_aktif_abonelikler
GROUP BY paket
ORDER BY aylik_tekrarlayan_gelir DESC;"""),

    # ------------------------------------------------------------------ 2
    dict(no=2, ad="Aylık gelir ve bir önceki aya göre değişim oranı",
         amac="Gelirin ay ay nasıl değiştiğini ve aylık büyüme yüzdesini hesaplar.",
         teknikler=[], ileri=True,
         parametreler=[dict(ad="baslangic", etiket="Başlangıç ayı", tur="date", varsayilan="2025-07-01"),
                       dict(ad="bitis", etiket="Bitiş ayı", tur="date", varsayilan="2026-11-30")],
         sql="""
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
ORDER BY ay;"""),

    # ------------------------------------------------------------------ 3
    dict(no=3, ad="Belirli dönemde en çok token harcayan ilk 10 kullanıcı",
         amac="Seçilen tarih aralığında platformu en yoğun kullanan 10 kullanıcıyı ve paketlerini listeler.",
         teknikler=["3+ TABLO JOIN"], ileri=True,
         parametreler=[dict(ad="baslangic", etiket="Başlangıç", tur="date", varsayilan="2026-11-01"),
                       dict(ad="bitis", etiket="Bitiş", tur="date", varsayilan="2026-11-30")],
         sql="""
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
ORDER BY toplam_token DESC;"""),

    # ------------------------------------------------------------------ 4
    dict(no=4, ad="Kayıt olup uygulamayı hiç kullanmamış kullanıcılar",
         amac="Hiç kullanım kaydı olmayan (aktivasyonu gerçekleşmemiş) kullanıcıları bulur.",
         teknikler=[], ileri=True, parametreler=[],
         sql="""
SELECT  u.kullanici_id,
        CONCAT(u.ad, N' ', u.soyad)   AS kullanici,
        u.eposta,
        u.kayit_tarihi,
        u.hesap_durumu
FROM    kullanici u
LEFT JOIN kullanim_kaydi k ON k.kullanici_id = u.kullanici_id
WHERE   k.kayit_id IS NULL
ORDER BY u.kayit_tarihi DESC;"""),

    # ------------------------------------------------------------------ 5
    dict(no=5, ad="Hiçbir pakette sunulmayan özellikler",
         amac="Tanımlanmış ama henüz hiçbir pakete eklenmemiş özellikleri gösterir.",
         teknikler=[], ileri=False, parametreler=[],
         sql="""
SELECT  o.ozellik_id, o.ad, o.aciklama
FROM    ozellik o
LEFT JOIN paket_ozellik po ON po.ozellik_id = o.ozellik_id
WHERE   po.paket_id IS NULL;"""),

    # ------------------------------------------------------------------ 6
    dict(no=6, ad="Kendi paketinin ortalamasının üzerinde token harcayan kullanıcılar",
         amac="Seçilen ayda, aynı paketteki kullanıcıların ortalamasının belirtilen katından fazla token harcayanları bulur.",
         teknikler=["CORRELATED SUBQUERY"], ileri=True,
         parametreler=[dict(ad="ay", etiket="Ay (ilk gün)", tur="date", varsayilan="2026-11-01"),
                       dict(ad="kat", etiket="Ortalamanın kaç katı", tur="number", varsayilan=2)],
         sql="""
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
ORDER BY d.paket_id, d.toplam_token DESC;"""),

    # ------------------------------------------------------------------ 7
    dict(no=7, ad="Her pakette en çok kullanılan yapay zekâ modeli",
         amac="Aktif aboneler arasında her paket için en fazla istek alan modeli bulur.",
         teknikler=["CORRELATED SUBQUERY", "3+ TABLO JOIN"], ileri=True, parametreler=[],
         sql="""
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
ORDER BY d.paket_id;"""),

    # ------------------------------------------------------------------ 8
    dict(no=8, ad="İptal nedenlerinin dağılımı ve yüzdesi",
         amac="Abonelerin neden ayrıldığını ve her nedenin toplam iptaller içindeki payını gösterir.",
         teknikler=[], ileri=True, parametreler=[],
         sql="""
SELECT  n.ad                               AS iptal_nedeni,
        COUNT(*)                           AS iptal_sayisi,
        CAST(100.0 * COUNT(*) / (SELECT COUNT(*) FROM iptal_kaydi) AS DECIMAL(5,1)) AS yuzde
FROM    iptal_kaydi i
JOIN    iptal_nedeni n ON n.neden_id = i.neden_id
GROUP BY n.ad
ORDER BY iptal_sayisi DESC;"""),

    # ------------------------------------------------------------------ 9
    dict(no=9, ad="Fiyat artışı öncesi ve sonrası iptal karşılaştırması",
         amac="01.07.2026 fiyat artışından önceki ve sonraki 3 aylık dönemde paket bazında iptalleri karşılaştırır.",
         teknikler=[], ileri=True,
         parametreler=[dict(ad="artis_tarihi", etiket="Fiyat artış tarihi", tur="date", varsayilan="2026-07-01")],
         sql="""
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
ORDER BY p.ad;"""),

    # ------------------------------------------------------------------ 10
    dict(no=10, ad="Ülke ve bölgeye göre ücretli abone oranı",
         amac="Her ülkede aktif abonelerin yüzde kaçının ücretli pakette olduğunu karşılaştırır (bölgesel performans).",
         teknikler=["3+ TABLO JOIN"], ileri=True,
         parametreler=[dict(ad="min_abone", etiket="En az abone sayısı", tur="number", varsayilan=20)],
         sql="""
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
ORDER BY ucretli_orani DESC;"""),

    # ------------------------------------------------------------------ 11
    dict(no=11, ad="Aylık token kotasının belirli yüzdesini aşan kullanıcılar",
         amac="Seçilen ayda kotasının eşik değerini aşan kullanıcıları bulur (yükseltme teklifi için aday liste).",
         teknikler=[], ileri=True,
         parametreler=[dict(ad="ay", etiket="Ay (ilk gün)", tur="date", varsayilan="2026-11-01"),
                       dict(ad="esik", etiket="Kota eşiği (%)", tur="number", varsayilan=90)],
         sql="""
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
ORDER BY kota_kullanim_yuzde DESC;"""),

    # ------------------------------------------------------------------ 12
    dict(no=12, ad="Ücretsizden ücretli pakete geçiş süresi",
         amac="Kullanıcıların kayıttan sonra ortalama kaç günde ücretli pakete geçtiğini hedef pakete göre hesaplar.",
         teknikler=["3+ TABLO JOIN"], ileri=False, parametreler=[],
         sql="""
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
ORDER BY gecis_sayisi DESC;"""),

    # ------------------------------------------------------------------ 13
    dict(no=13, ad="Paket bazında ödeme istatistikleri",
         amac="Her paket için başarılı ödemelerin sayısını, toplamını, en düşük, en yüksek ve ortalama tutarını verir.",
         teknikler=["3+ TABLO JOIN"], ileri=False, parametreler=[],
         sql="""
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
ORDER BY toplam_tahsilat DESC;"""),

    # ------------------------------------------------------------------ 14
    dict(no=14, ad="Öğrenci ve diğer kullanıcılarda iptal (churn) oranı",
         amac="Ücretli abonelikler içinde iptal edilenlerin oranını öğrenci / öğrenci olmayan olarak karşılaştırır.",
         teknikler=[], ileri=True, parametreler=[],
         sql="""
SELECT  CASE WHEN u.ogrenci_mi = 1 THEN N'Öğrenci' ELSE N'Öğrenci değil' END  AS kullanici_tipi,
        COUNT(*)                                                       AS ucretli_abonelik,
        SUM(CASE WHEN a.durum = 'iptal' THEN 1 ELSE 0 END)             AS iptal_edilen,
        CAST(100.0 * SUM(CASE WHEN a.durum = 'iptal' THEN 1 ELSE 0 END) / COUNT(*) AS DECIMAL(5,1)) AS iptal_orani
FROM    abonelik a
JOIN    kullanici u ON u.kullanici_id = a.kullanici_id
JOIN    paket p     ON p.paket_id     = a.paket_id
WHERE   p.ad IN (N'Plus', N'Pro')
GROUP BY u.ogrenci_mi;"""),

    # ------------------------------------------------------------------ 15
    dict(no=15, ad="Birden fazla başarısız ödemesi olan kullanıcılar",
         amac="Ödeme sorunu yaşayan, ödeme hatırlatması veya destek ile aranması gereken kullanıcıları listeler.",
         teknikler=["3+ TABLO JOIN"], ileri=False,
         parametreler=[dict(ad="min_hata", etiket="En az başarısız ödeme", tur="number", varsayilan=2)],
         sql="""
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
ORDER BY basarisiz_odeme DESC, son_hata_tarihi DESC;"""),

    # ------------------------------------------------------------------ 16
    dict(no=16, ad="Destek taleplerinde kategoriye göre ortalama çözüm süresi",
         amac="Çözülmüş taleplerin kategori ve önceliğe göre ortalama kaç saatte kapandığını gösterir.",
         teknikler=[], ileri=False, parametreler=[],
         sql="""
SELECT  kategori,
        oncelik,
        COUNT(*)  AS cozulen_talep,
        CAST(AVG(DATEDIFF(MINUTE, olusturma_tarihi, kapanis_tarihi) / 60.0) AS DECIMAL(8,1)) AS ort_cozum_saat
FROM    destek_talebi
WHERE   durum = 'cozuldu'
  AND   oncelik IN ('yuksek', 'normal', 'dusuk')
GROUP BY kategori, oncelik
ORDER BY kategori, ort_cozum_saat;"""),

    # ------------------------------------------------------------------ 17
    dict(no=17, ad="İsim veya e-posta ile kullanıcı arama",
         amac="Girilen anahtar kelimeyi ad, soyad veya e-postada arar (büyük/küçük harf duyarsız).",
         teknikler=[], ileri=False,
         parametreler=[dict(ad="anahtar", etiket="Anahtar kelime", tur="text", varsayilan="yilmaz")],
         sql="""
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
ORDER BY u.soyad, u.ad;"""),

    # ------------------------------------------------------------------ 18
    dict(no=18, ad="Seçilen ülkelerdeki Pro aboneler",
         amac="Belirli ülkelerdeki aktif Pro abonelerini şehirleriyle listeler (bölgesel kampanya hedefleme).",
         teknikler=[], ileri=False,
         parametreler=[dict(ad="ulkeler", etiket="Ülke kodları (virgülle)", tur="list", varsayilan="DE,NL,GB")],
         sql="""
SELECT  aa.kullanici,
        aa.sehir,
        aa.ulke,
        aa.baslangic_tarihi,
        aa.aylik_gelir_katkisi
FROM    v_aktif_abonelikler aa
JOIN    ulke ul ON ul.ulke_id = aa.ulke_id
WHERE   aa.paket = N'Pro'
  AND   ul.iso_kod IN (SELECT LTRIM(RTRIM(value)) FROM STRING_SPLIT(UPPER(@ulkeler), ','))
ORDER BY aa.ulke, aa.sehir;"""),

    # ------------------------------------------------------------------ 19
    dict(no=19, ad="Ekip paketini kullanan şirketler ve koltuk sayıları",
         amac="Kurumların aktif kullanıcı sayısını ve aylık gelir katkısını gösterir; belirli büyüklüğün üstündekileri listeler.",
         teknikler=[], ileri=False,
         parametreler=[dict(ad="min_koltuk", etiket="En az aktif koltuk", tur="number", varsayilan=5)],
         sql="""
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
ORDER BY aktif_koltuk DESC;"""),

    # ------------------------------------------------------------------ 20
    dict(no=20, ad="Ücretli abonesi bulunan ülkeler ve şehirler",
         amac="En az bir aktif ücretli abonenin bulunduğu farklı ülke-şehir çiftlerini listeler.",
         teknikler=[], ileri=False, parametreler=[],
         sql="""
SELECT  DISTINCT ul.ad AS ulke, s.ad AS sehir
FROM    kullanici u
JOIN    sehir s  ON s.sehir_id = u.sehir_id
JOIN    ulke ul  ON ul.ulke_id = s.ulke_id
WHERE   u.kullanici_id IN (SELECT a.kullanici_id
                           FROM   abonelik a JOIN paket p ON p.paket_id = a.paket_id
                           WHERE  a.durum = 'aktif' AND p.aylik_ucret > 0)
ORDER BY ulke, sehir;"""),

    # ------------------------------------------------------------------ 21
    dict(no=21, ad="Aylık aktif kullanıcı sayısı (MAU)",
         amac="Her ay en az bir kez uygulamayı kullanan farklı kullanıcı sayısını ve kullanım hacmini gösterir.",
         teknikler=[], ileri=False,
         parametreler=[dict(ad="baslangic", etiket="Başlangıç", tur="date", varsayilan="2025-01-01"),
                       dict(ad="bitis", etiket="Bitiş", tur="date", varsayilan="2026-11-30")],
         sql="""
SELECT  CONVERT(CHAR(7), tarih, 120)      AS ay,
        COUNT(DISTINCT kullanici_id)      AS aylik_aktif_kullanici,
        SUM(istek_sayisi)                 AS toplam_istek
FROM    kullanim_kaydi
WHERE   tarih BETWEEN @baslangic AND @bitis
GROUP BY CONVERT(CHAR(7), tarih, 120)
ORDER BY ay;"""),

    # ------------------------------------------------------------------ 22
    dict(no=22, ad="Coder ve Vision kullanıp Ultra'yı hiç denememiş kullanıcılar",
         amac="Bir koşulu sağlayıp diğerini sağlamayan kayıtlar: gelişmiş modellere ilgili ama Ultra'yı denememiş aday kullanıcılar.",
         teknikler=[], ileri=True, parametreler=[],
         sql="""
SELECT  DISTINCT u.kullanici_id, CONCAT(u.ad, N' ', u.soyad) AS kullanici, aa.paket
FROM    kullanici u
JOIN    v_aktif_abonelikler aa ON aa.kullanici_id = u.kullanici_id
WHERE   u.kullanici_id IN (SELECT k.kullanici_id FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id
                           WHERE m.ad = N'Solea Coder')
  AND   u.kullanici_id IN (SELECT k.kullanici_id FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id
                           WHERE m.ad = N'Solea Vision')
  AND   u.kullanici_id NOT IN (SELECT k.kullanici_id FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id
                               WHERE m.ad = N'Solea Ultra')
ORDER BY aa.paket, kullanici;"""),

    # ------------------------------------------------------------------ 23
    dict(no=23, ad="Aynı gün en sık birlikte kullanılan model çiftleri",
         amac="Kullanıcıların aynı gün içinde hangi modelleri birlikte kullandığını bulur (paket tasarımı için).",
         teknikler=["3+ TABLO JOIN"], ileri=True, parametreler=[],
         sql="""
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
ORDER BY birlikte_kullanim_gunu DESC;"""),

    # ------------------------------------------------------------------ 24
    dict(no=24, ad="Her pakette son 30 günün en yoğun ilk 3 kullanıcısı",
         amac="Paket bazında sıralama yaparak her paketin en çok token harcayan 3 kullanıcısını gösterir.",
         teknikler=[], ileri=True,
         parametreler=[dict(ad="bitis", etiket="Bitiş tarihi", tur="date", varsayilan="2026-12-10")],
         sql="""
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
ORDER BY paket_id, sira;"""),

    # ------------------------------------------------------------------ 25
    dict(no=25, ad="Model bazında tahmini maliyet ve toplam içindeki payı",
         amac="Her modelin şirkete getirdiği tahmini altyapı maliyetini ve toplam maliyet içindeki yüzdesini hesaplar.",
         teknikler=[], ileri=True, parametreler=[],
         sql="""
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
ORDER BY maliyet_usd DESC;"""),

    # ------------------------------------------------------------------ 26
    dict(no=26, ad="Kullanımı geçmiş ortalamasından belirgin artan kullanıcılar",
         amac="Seçilen aydaki kullanımı, önceki 3 ayın ortalamasının belirtilen katını aşan kullanıcıları bulur.",
         teknikler=[], ileri=True,
         parametreler=[dict(ad="ay", etiket="Ay (ilk gün)", tur="date", varsayilan="2026-11-01"),
                       dict(ad="kat", etiket="Artış katı", tur="number", varsayilan=2)],
         sql="""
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
ORDER BY artis_kati DESC;"""),

    # ------------------------------------------------------------------ 27
    dict(no=27, ad="Kayıt ayına göre 3. ay tutundurma oranı (kohort analizi)",
         amac="Her ay kayıt olan kullanıcıların yüzde kaçının 3 ay sonra hâlâ uygulamayı kullandığını gösterir.",
         teknikler=[], ileri=True,
         parametreler=[dict(ad="baslangic", etiket="İlk kohort", tur="date", varsayilan="2025-01-01"),
                       dict(ad="bitis", etiket="Son kohort", tur="date", varsayilan="2026-08-31")],
         sql="""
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
ORDER BY kayit_ayi;"""),

    # ------------------------------------------------------------------ 28
    dict(no=28, ad="Paketlerin özellik ve model listesi",
         amac="Her paketin fiyatını, kotasını, içerdiği özellikleri ve erişilebilen modelleri tek tabloda gösterir.",
         teknikler=["3+ TABLO JOIN"], ileri=False, parametreler=[],
         sql="""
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
ORDER BY p.seviye;"""),

    # ------------------------------------------------------------------ 29
    dict(no=29, ad="Olası mükerrer kullanıcılar (aynı ad-soyad ve şehir)",
         amac="Aynı ad, soyad ve şehre sahip birden fazla hesabı tespit eder (tekrarlanan kayıt kontrolü).",
         teknikler=[], ileri=True, parametreler=[],
         sql="""
SELECT  u.ad, u.soyad, s.ad AS sehir,
        COUNT(*)                         AS hesap_sayisi,
        STRING_AGG(u.eposta, N', ')      AS e_postalar
FROM    kullanici u
JOIN    sehir s ON s.sehir_id = u.sehir_id
GROUP BY u.ad, u.soyad, s.ad
HAVING  COUNT(*) > 1
ORDER BY hesap_sayisi DESC, u.soyad;"""),

    # ------------------------------------------------------------------ 30
    dict(no=30, ad="Veri aktarım geçmişi ve reddedilen kayıtlar",
         amac="Hangi kaynaktan ne zaman kaç kayıt aktarıldığını ve temizlemede reddedilen kayıtları gösterir.",
         teknikler=[], ileri=False, parametreler=[],
         sql="""
SELECT  hedef_tablo,
        kaynak_dosya,
        CONVERT(CHAR(16), aktarim_zamani, 120) AS aktarim_zamani,
        okunan_kayit,
        eklenen_kayit,
        reddedilen_kayit,
        CASE WHEN reddedilen_kayit = 0 THEN N'Temiz' ELSE notlar END AS durum
FROM    veri_aktarimi
WHERE   okunan_kayit > 0
ORDER BY reddedilen_kayit DESC, hedef_tablo;"""),
]


# ======================================================================
#  VERİ DEĞİŞTİREN SORGULAR (INSERT / UPDATE / DELETE)
#  Yönetim ekranlarındaki düğmeler bu komutları çalıştırır. "ornek" değerleri
#  TumKodlar.sql'de ve testlerde kullanılır; "(SELECT ...)" ile başlayan örnek
#  değerler o an veritabanından hesaplanır.
# ======================================================================
CRUD_SORGULARI = [
    # ---- INSERT
    dict(kod="I1", tur="INSERT", ad="Yeni kullanıcı kaydı", ekran="Kullanıcılar",
         sql="""INSERT INTO kullanici (ad, soyad, eposta, sehir_id, organizasyon_id, ogrenci_mi)
OUTPUT INSERTED.kullanici_id
VALUES (@ad, @soyad, LOWER(TRIM(@eposta)), @sehir_id, @organizasyon_id, @ogrenci_mi);""",
         ornek=dict(ad="Ece Güneş", soyad="Dağ", eposta="ece.dag@example.com", sehir_id=1, organizasyon_id=None,
                    ogrenci_mi=True)),
    dict(kod="I2", tur="INSERT", ad="Kullanıcıya yeni abonelik başlatma", ekran="Abonelikler",
         sql="""INSERT INTO abonelik (kullanici_id, paket_id, odeme_periyodu, baslangic_tarihi)
OUTPUT INSERTED.abonelik_id
VALUES (@kullanici_id, @paket_id, @odeme_periyodu, @baslangic_tarihi);""",
         ornek=dict(kullanici_id="(SELECT MIN(u.kullanici_id) FROM kullanici u WHERE u.hesap_durumu = 'aktif' "
                                 "AND NOT EXISTS (SELECT 1 FROM abonelik a WHERE a.kullanici_id = u.kullanici_id "
                                 "AND a.durum = 'aktif'))", paket_id=3, odeme_periyodu="aylik",
                    baslangic_tarihi="2026-12-10")),
    dict(kod="I3", tur="INSERT", ad="Ödeme kaydı ekleme", ekran="Ödemeler",
         sql="""INSERT INTO odeme (abonelik_id, yontem_id, tutar, odeme_tarihi, donem_baslangic, donem_bitis, durum)
VALUES (@abonelik_id, @yontem_id, @tutar, @odeme_tarihi, @donem_baslangic, @donem_bitis, @durum);""",
         ornek=dict(abonelik_id="(SELECT MAX(abonelik_id) FROM abonelik)", yontem_id=1, tutar=239.40,
                    odeme_tarihi="2026-12-10", donem_baslangic="2026-12-10", donem_bitis="2027-01-10",
                    durum="basarili")),
    dict(kod="I4", tur="INSERT", ad="Destek talebi oluşturma", ekran="Destek Talepleri",
         sql="""INSERT INTO destek_talebi (kullanici_id, kategori, konu, oncelik)
VALUES (@kullanici_id, @kategori, @konu, @oncelik);""",
         ornek=dict(kullanici_id="(SELECT MAX(kullanici_id) FROM kullanici)", kategori="odeme",
                    konu="Öğrenci indirimi uygulanmadı", oncelik="yuksek")),
    dict(kod="I5", tur="INSERT", ad="Pakete özellik ekleme", ekran="Paketler",
         sql="""INSERT INTO paket_ozellik (paket_id, ozellik_id)
VALUES (@paket_id, @ozellik_id);""",
         ornek=dict(paket_id=4, ozellik_id=14)),
    # ---- UPDATE
    dict(kod="U1", tur="UPDATE", ad="Abonelik paketini yükseltme / düşürme", ekran="Abonelikler",
         sql="""-- Önce geçmiş kaydı tutulur, sonra güncel paket değiştirilir (aynı işlem/transaction içinde)
INSERT INTO paket_degisikligi (abonelik_id, eski_paket_id, yeni_paket_id, degisiklik_tarihi, degisiklik_tipi)
SELECT a.abonelik_id, a.paket_id, @yeni_paket_id, @tarih,
       CASE WHEN yeni.seviye > eski.seviye THEN 'yukseltme' ELSE 'dusurme' END
FROM   abonelik a JOIN paket eski ON eski.paket_id = a.paket_id
                  JOIN paket yeni ON yeni.paket_id = @yeni_paket_id
WHERE  a.abonelik_id = @abonelik_id AND a.durum = 'aktif';
UPDATE abonelik SET paket_id = @yeni_paket_id
WHERE  abonelik_id = @abonelik_id AND durum = 'aktif';""",
         ornek=dict(abonelik_id="(SELECT MAX(abonelik_id) FROM abonelik)", yeni_paket_id=4, tarih="2026-12-10")),
    dict(kod="U2", tur="UPDATE", ad="Aboneliği iptal etme", ekran="Abonelikler",
         sql="""UPDATE abonelik
SET    durum = 'iptal', bitis_tarihi = @tarih, otomatik_yenileme = 0
WHERE  abonelik_id = @abonelik_id AND durum = 'aktif';
INSERT INTO iptal_kaydi (abonelik_id, neden_id, iptal_tarihi, geri_bildirim)
VALUES (@abonelik_id, @neden_id, @tarih, @geri_bildirim);""",
         ornek=dict(abonelik_id="(SELECT MAX(abonelik_id) FROM abonelik)", tarih="2026-12-10", neden_id=1,
                    geri_bildirim="Deneme amaçlı iptal")),
    dict(kod="U3", tur="UPDATE", ad="Destek talebini çözüldü olarak kapatma", ekran="Destek Talepleri",
         sql="""UPDATE destek_talebi
SET    durum = 'cozuldu', kapanis_tarihi = SYSDATETIME()
WHERE  talep_id = @talep_id AND durum <> 'cozuldu';""",
         ornek=dict(talep_id="(SELECT MAX(talep_id) FROM destek_talebi)")),
    dict(kod="U4", tur="UPDATE", ad="Paket fiyatını güncelleme", ekran="Paketler",
         sql="""UPDATE paket
SET    aylik_ucret = @aylik_ucret, yillik_ucret = @yillik_ucret
WHERE  paket_id = @paket_id;""",
         ornek=dict(paket_id=3, aylik_ucret=429, yillik_ucret=4290)),
    dict(kod="U5", tur="UPDATE", ad="Kullanıcı hesabını askıya alma / aktifleştirme", ekran="Kullanıcılar",
         sql="""UPDATE kullanici
SET    hesap_durumu = @hesap_durumu
WHERE  kullanici_id = @kullanici_id;""",
         ornek=dict(kullanici_id="(SELECT MAX(kullanici_id) FROM kullanici)", hesap_durumu="askida")),
    # ---- DELETE
    dict(kod="D1", tur="DELETE", ad="Paketten özellik kaldırma", ekran="Paketler",
         sql="""DELETE FROM paket_ozellik
WHERE  paket_id = @paket_id AND ozellik_id = @ozellik_id;""",
         ornek=dict(paket_id=4, ozellik_id=14)),
    dict(kod="D2", tur="DELETE", ad="Destek talebini silme", ekran="Destek Talepleri",
         sql="""DELETE FROM destek_talebi
WHERE  talep_id = @talep_id;""",
         ornek=dict(talep_id="(SELECT MAX(talep_id) FROM destek_talebi)")),
    dict(kod="D3", tur="DELETE", ad="Başarısız ödeme kaydını silme", ekran="Ödemeler",
         sql="""DELETE FROM odeme
WHERE  odeme_id = @odeme_id AND durum = 'basarisiz';""",
         ornek=dict(odeme_id="(SELECT MAX(odeme_id) FROM odeme WHERE durum = 'basarisiz')")),
    dict(kod="D4", tur="DELETE", ad="Belirli tarihten eski kullanım kayıtlarını arşivden silme", ekran="Kullanım",
         sql="""DELETE FROM kullanim_kaydi
WHERE  kullanici_id = @kullanici_id AND tarih < @tarih;""",
         ornek=dict(kullanici_id="(SELECT MIN(kullanici_id) FROM kullanim_kaydi WHERE tarih < '2025-02-01')",
                    tarih="2025-02-01")),
    dict(kod="D5", tur="DELETE", ad="Emekliye ayrılan modeli paketlerden kaldırma", ekran="Paketler",
         sql="""DELETE FROM paket_model
WHERE  model_id = @model_id
  AND  model_id IN (SELECT model_id FROM ai_model WHERE aktif_mi = 0);""",
         ornek=dict(model_id=2)),
    dict(kod="D6", tur="DELETE", ad="Kullanıcıyı silme", ekran="Kullanıcılar",
         sql="""-- Aboneliği olan kullanıcı silinemez: abonelik.kullanici_id FK'si silmeye izin vermez (NO ACTION).
-- Veritabanı silmeyi reddeder, uygulama bunu anlaşılır bir mesajla gösterir (veri bütünlüğü).
DELETE FROM kullanici
WHERE  kullanici_id = @kullanici_id;""",
         ornek=dict(kullanici_id="(SELECT MAX(u.kullanici_id) FROM kullanici u WHERE NOT EXISTS "
                                 "(SELECT 1 FROM abonelik a WHERE a.kullanici_id = u.kullanici_id))")),
]


def komutlara_ayir(sql: str) -> list[str]:
    """Birden fazla komut içeren CRUD metnini (ör. U1, U2) tek tek komutlara böler.
    Yorum satırları atılır; komutlar aynı işlem (transaction) içinde sırayla çalıştırılır."""
    satirlar = [s for s in sql.splitlines() if not s.strip().startswith("--")]
    return [k.strip() for k in "\n".join(satirlar).split(";\n") if k.strip()]


# ----------------------------------------------------------------------
#  Teknik etiketlerinin doğruluğu
#  Etiketler SQL metninden otomatik çıkarılır; böylece "bu sorguda HAVING var"
#  gibi bir etiket SQL'de gerçekten olmayan bir tekniği gösteremez. SQL'den
#  çıkarılamayan iki etiket (CORRELATED SUBQUERY, 3+ TABLO JOIN) elle verilir.
# ----------------------------------------------------------------------
_KURALLAR = [
    ("INNER JOIN", r"(?<!LEFT )\bJOIN\b"), ("LEFT JOIN", r"\bLEFT JOIN\b"), ("WHERE", r"\bWHERE\b"),
    ("LIKE", r"\bLIKE\b"), ("BETWEEN", r"\bBETWEEN\b"), ("IN", r"\bIN\s*\("), ("DISTINCT", r"\bDISTINCT\b"),
    ("GROUP BY", r"\bGROUP BY\b"), ("HAVING", r"\bHAVING\b"), ("ORDER BY", r"\bORDER BY\b"),
    ("COUNT", r"\bCOUNT\("), ("SUM", r"\bSUM\("), ("AVG", r"\bAVG\("), ("MIN", r"\bMIN\("), ("MAX", r"\bMAX\("),
    ("CASE WHEN", r"\bCASE\s+WHEN\b"), ("SUBQUERY", r"(?<!AS )\(\s*SELECT\b"),
    ("VIEW", r"\bv_\w+"), ("CTE (WITH)", r"^\s*WITH\b"), ("TOP", r"\bTOP\s*\("),
    ("WINDOW (LAG)", r"\bLAG\("), ("WINDOW (ROW_NUMBER)", r"\bROW_NUMBER\("),
]
_ELLE = ("CORRELATED SUBQUERY", "3+ TABLO JOIN")
for _s in SELECT_SORGULARI:
    _elle = [t for t in _s["teknikler"] if t in _ELLE]
    _bulunan = [ad for ad, desen in _KURALLAR if re.search(desen, _s["sql"], re.M)]
    if "CORRELATED SUBQUERY" in _elle and "SUBQUERY" not in _bulunan:
        _bulunan.append("SUBQUERY")
    _s["teknikler"] = _elle + _bulunan
