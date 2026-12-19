"""
Dashboard verileri (SQL Server)
===============================
Dashboard'daki tüm sayılar ve grafikler bu dosyadaki parametreli sorgulardan,
her istekte veritabanından canlı olarak hesaplanır (sabit değer yoktur).

Ortak filtreler:
  @bas, @bit : tarih aralığı
  @paket     : paket_id (boş = tümü)
  @ulke      : ulke_id  (boş = tümü)
"""
from db import sorgu, tek

PAKET_F = "(@paket IS NULL OR a.paket_id = @paket)"
ULKE_F = "(@ulke IS NULL OR s.ulke_id = @ulke)"
# Kullanıcının güncel aktif paketine göre filtre (kullanım, destek gibi kullanıcıya bağlı tablolar için)
KULLANICI_PAKET_F = """(@paket IS NULL OR EXISTS (
    SELECT 1 FROM abonelik ak WHERE ak.kullanici_id = u.kullanici_id
    AND ak.durum = 'aktif' AND ak.paket_id = @paket))"""


def f_sayi(v):
    return float(v or 0)


def kpiler(f):
    aktif = tek(f"""
        SELECT COUNT(*) AS aktif_abone,
               COALESCE(SUM(aylik_gelir_katkisi), 0) AS mrr,
               SUM(CASE WHEN aylik_gelir_katkisi > 0 THEN 1 ELSE 0 END) AS ucretli_abone
        FROM   v_aktif_abonelikler a
        WHERE  {PAKET_F} AND (@ulke IS NULL OR a.ulke_id = @ulke)""", f)
    gelir = tek(f"""
        SELECT COALESCE(SUM(o.tutar), 0) AS gelir
        FROM   odeme o
        JOIN   abonelik a  ON a.abonelik_id  = o.abonelik_id
        JOIN   kullanici u ON u.kullanici_id = a.kullanici_id
        JOIN   sehir s     ON s.sehir_id     = u.sehir_id
        WHERE  o.durum = 'basarili' AND o.odeme_tarihi BETWEEN @bas AND @bit
          AND  {PAKET_F} AND {ULKE_F}""", f)
    mau = tek(f"""
        SELECT COUNT(DISTINCT k.kullanici_id) AS aktif_kullanici
        FROM   kullanim_kaydi k
        JOIN   kullanici u ON u.kullanici_id = k.kullanici_id
        JOIN   sehir s     ON s.sehir_id     = u.sehir_id
        WHERE  k.tarih BETWEEN DATEADD(DAY, -29, @bit) AND @bit
          AND  {KULLANICI_PAKET_F} AND {ULKE_F}""", f)
    churn = tek(f"""
        SELECT SUM(CASE WHEN i.iptal_tarihi BETWEEN @bas AND @bit THEN 1 ELSE 0 END) AS iptal,
               COUNT(*) AS ucretli_abonelik
        FROM   abonelik a
        JOIN   paket p     ON p.paket_id     = a.paket_id
        JOIN   kullanici u ON u.kullanici_id = a.kullanici_id
        JOIN   sehir s     ON s.sehir_id     = u.sehir_id
        LEFT JOIN iptal_kaydi i ON i.abonelik_id = a.abonelik_id
        WHERE  p.aylik_ucret > 0
          AND  a.baslangic_tarihi <= @bit
          AND  (a.bitis_tarihi IS NULL OR a.bitis_tarihi >= @bas)
          AND  {PAKET_F} AND {ULKE_F}""", f)
    destek = tek(f"""
        SELECT SUM(CASE WHEN d.durum <> 'cozuldu' THEN 1 ELSE 0 END) AS acik_talep,
               SUM(CASE WHEN d.durum <> 'cozuldu' AND d.oncelik = 'yuksek' THEN 1 ELSE 0 END) AS acil_talep
        FROM   destek_talebi d
        JOIN   kullanici u ON u.kullanici_id = d.kullanici_id
        JOIN   sehir s     ON s.sehir_id     = u.sehir_id
        WHERE  {KULLANICI_PAKET_F} AND {ULKE_F}""", f)
    iptal, ucretli = churn["iptal"] or 0, churn["ucretli_abonelik"] or 0
    return dict(aktif_abone=aktif["aktif_abone"], ucretli_abone=aktif["ucretli_abone"] or 0,
                mrr=f_sayi(aktif["mrr"]), gelir=f_sayi(gelir["gelir"]), aktif_kullanici=mau["aktif_kullanici"],
                iptal=iptal, iptal_orani=round(100 * iptal / ucretli, 1) if ucretli else 0,
                acik_talep=destek["acik_talep"] or 0, acil_talep=destek["acil_talep"] or 0)


def yorunge(f):
    """Dashboard'daki güneş sistemi görseli: paket başına aktif abone ve gelir katkısı."""
    satirlar = sorgu("""
        SELECT p.paket_id, p.ad AS paket, p.seviye,
               COUNT(a.abonelik_id) AS abone,
               COALESCE(SUM(a.aylik_gelir_katkisi), 0) AS mrr
        FROM   paket p
        LEFT JOIN v_aktif_abonelikler a ON a.paket_id = p.paket_id AND (@ulke IS NULL OR a.ulke_id = @ulke)
        WHERE  p.satista_mi = 1
        GROUP BY p.paket_id, p.ad, p.seviye
        ORDER BY p.seviye""", f)
    for r in satirlar:
        r["mrr"] = f_sayi(r["mrr"])
    return satirlar


def aylik_gelir(f):
    satirlar = sorgu(f"""
        SELECT CONVERT(CHAR(7), o.odeme_tarihi, 120) AS ay,
               SUM(o.tutar) AS gelir,
               COUNT(DISTINCT a.kullanici_id) AS odeyen
        FROM   odeme o
        JOIN   abonelik a  ON a.abonelik_id  = o.abonelik_id
        JOIN   kullanici u ON u.kullanici_id = a.kullanici_id
        JOIN   sehir s     ON s.sehir_id     = u.sehir_id
        WHERE  o.durum = 'basarili' AND o.odeme_tarihi BETWEEN @bas AND @bit
          AND  {PAKET_F} AND {ULKE_F}
        GROUP BY CONVERT(CHAR(7), o.odeme_tarihi, 120)
        ORDER BY ay""", f)
    for r in satirlar:
        r["gelir"] = f_sayi(r["gelir"])
    return satirlar


def kayit_iptal(f):
    """Aylık yeni kullanıcı ve iptal sayıları (büyüme ve kayıp yan yana)."""
    return sorgu(f"""
        WITH aylar AS (
            SELECT CAST(DATEFROMPARTS(YEAR(@bas), MONTH(@bas), 1) AS DATE) AS ay
            UNION ALL
            SELECT CAST(DATEADD(MONTH, 1, ay) AS DATE) FROM aylar WHERE DATEADD(MONTH, 1, ay) <= @bit
        ),
        kayit AS (
            SELECT CONVERT(CHAR(7), u.kayit_tarihi, 120) AS ay, COUNT(*) AS yeni
            FROM kullanici u JOIN sehir s ON s.sehir_id = u.sehir_id
            WHERE u.kayit_tarihi BETWEEN @bas AND @bit AND {ULKE_F}
              AND (@paket IS NULL OR EXISTS (SELECT 1 FROM abonelik a WHERE a.kullanici_id = u.kullanici_id
                                             AND {PAKET_F}))
            GROUP BY CONVERT(CHAR(7), u.kayit_tarihi, 120)
        ),
        iptal AS (
            SELECT CONVERT(CHAR(7), i.iptal_tarihi, 120) AS ay, COUNT(*) AS iptal
            FROM iptal_kaydi i
            JOIN abonelik a  ON a.abonelik_id  = i.abonelik_id
            JOIN kullanici u ON u.kullanici_id = a.kullanici_id
            JOIN sehir s     ON s.sehir_id     = u.sehir_id
            WHERE i.iptal_tarihi BETWEEN @bas AND @bit AND {PAKET_F} AND {ULKE_F}
            GROUP BY CONVERT(CHAR(7), i.iptal_tarihi, 120)
        )
        SELECT CONVERT(CHAR(7), aylar.ay, 120) AS ay, COALESCE(kayit.yeni, 0) AS yeni, COALESCE(iptal.iptal, 0) AS iptal
        FROM aylar
        LEFT JOIN kayit ON kayit.ay = CONVERT(CHAR(7), aylar.ay, 120)
        LEFT JOIN iptal ON iptal.ay = CONVERT(CHAR(7), aylar.ay, 120)
        ORDER BY aylar.ay
        OPTION (MAXRECURSION 400)""", f)


def model_kullanimi(f):
    satirlar = sorgu(f"""
        SELECT m.ad AS model, m.tur,
               CAST(SUM(k.girdi_token + k.cikti_token) / 1000000.0 AS DECIMAL(12,1)) AS milyon_token,
               SUM(k.istek_sayisi) AS istek
        FROM   kullanim_kaydi k
        JOIN   ai_model m  ON m.model_id     = k.model_id
        JOIN   kullanici u ON u.kullanici_id = k.kullanici_id
        JOIN   sehir s     ON s.sehir_id     = u.sehir_id
        WHERE  k.tarih BETWEEN @bas AND @bit AND {KULLANICI_PAKET_F} AND {ULKE_F}
        GROUP BY m.ad, m.tur
        ORDER BY milyon_token DESC""", f)
    for r in satirlar:
        r["milyon_token"] = f_sayi(r["milyon_token"])
    return satirlar


def iptal_nedenleri(f):
    return sorgu(f"""
        SELECT n.ad AS neden, COUNT(i.abonelik_id) AS sayi
        FROM   iptal_nedeni n
        LEFT JOIN (SELECT i.abonelik_id, i.neden_id FROM iptal_kaydi i
                   JOIN abonelik a  ON a.abonelik_id  = i.abonelik_id
                   JOIN kullanici u ON u.kullanici_id = a.kullanici_id
                   JOIN sehir s     ON s.sehir_id     = u.sehir_id
                   WHERE i.iptal_tarihi BETWEEN @bas AND @bit AND {PAKET_F} AND {ULKE_F}) i
               ON i.neden_id = n.neden_id
        GROUP BY n.ad
        ORDER BY sayi DESC""", f)


def ulke_dagilimi(f):
    return sorgu("""
        SELECT aa.ulke,
               SUM(CASE WHEN aa.aylik_gelir_katkisi > 0 THEN 1 ELSE 0 END) AS ucretli,
               SUM(CASE WHEN aa.aylik_gelir_katkisi = 0 THEN 1 ELSE 0 END) AS ucretsiz
        FROM   v_aktif_abonelikler aa
        WHERE  (@paket IS NULL OR aa.paket_id = @paket)
          AND  (@ulke IS NULL OR aa.ulke_id = @ulke)
        GROUP BY aa.ulke
        ORDER BY COUNT(*) DESC""", f)


def kohort(f):
    """Kayıt ayına göre sonraki aylarda uygulamayı kullananların yüzdesi (ısı haritası)."""
    satirlar = sorgu(f"""
        WITH kohort AS (
            SELECT u.kullanici_id, DATEFROMPARTS(YEAR(u.kayit_tarihi), MONTH(u.kayit_tarihi), 1) AS km
            FROM   kullanici u JOIN sehir s ON s.sehir_id = u.sehir_id
            WHERE  u.kayit_tarihi BETWEEN @bas AND @bit AND {ULKE_F} AND {KULLANICI_PAKET_F}
        ),
        boyut AS (SELECT km, COUNT(*) AS boyut FROM kohort GROUP BY km),
        aktif AS (
            SELECT DISTINCT k.kullanici_id, DATEFROMPARTS(YEAR(k.tarih), MONTH(k.tarih), 1) AS am
            FROM   kullanim_kaydi k JOIN kohort ko ON ko.kullanici_id = k.kullanici_id
        )
        SELECT CONVERT(CHAR(7), k.km, 120) AS kohort, b.boyut,
               DATEDIFF(MONTH, k.km, a.am) AS ay_farki,
               COUNT(DISTINCT a.kullanici_id) AS aktif
        FROM   kohort k
        JOIN   aktif a ON a.kullanici_id = k.kullanici_id
        JOIN   boyut b ON b.km = k.km
        WHERE  a.am >= k.km AND a.am <= @bit AND a.am <= DATEADD(MONTH, 6, k.km)
        GROUP BY k.km, b.boyut, DATEDIFF(MONTH, k.km, a.am)
        ORDER BY k.km, ay_farki""", f)
    tablo = {}
    for r in satirlar:
        t = tablo.setdefault(r["kohort"], {"kohort": r["kohort"], "boyut": r["boyut"], "oranlar": {}})
        t["oranlar"][r["ay_farki"]] = round(100 * r["aktif"] / r["boyut"]) if r["boyut"] else 0
    return list(tablo.values())[-12:]


# ---------------------------------------------------------------- yeni arayüz için ek veriler
AKTIF_AN = "(a.baslangic_tarihi <= {t} AND (a.bitis_tarihi IS NULL OR a.bitis_tarihi >= {t}))"


def paket_ozet(f):
    """Her satıştaki paket için: güncel aktif abone, aylık gelir, son 90 günde büyüme ve tutundurma.
    Büyüme  = (dönem sonunda aktif − 90 gün önce aktif) / 90 gün önce aktif
    Tutundurma = 90 gün önce aktif olan aboneliklerin dönem sonunda hâlâ aktif olanların oranı"""
    satirlar = sorgu(f"""
        SELECT p.paket_id, p.ad AS paket, p.aciklama, p.seviye, p.aylik_ucret,
               SUM(CASE WHEN {AKTIF_AN.format(t='@bit')} THEN 1 ELSE 0 END)                      AS donem_sonu,
               SUM(CASE WHEN {AKTIF_AN.format(t='DATEADD(DAY, -90, @bit)')} THEN 1 ELSE 0 END)   AS onceki,
               SUM(CASE WHEN {AKTIF_AN.format(t='DATEADD(DAY, -90, @bit)')}
                         AND (a.bitis_tarihi IS NULL OR a.bitis_tarihi >= @bit) THEN 1 ELSE 0 END) AS kalan
        FROM   paket p
        LEFT JOIN abonelik a  ON a.paket_id = p.paket_id
        LEFT JOIN kullanici u ON u.kullanici_id = a.kullanici_id
        LEFT JOIN sehir s     ON s.sehir_id = u.sehir_id
        WHERE  p.satista_mi = 1 AND (a.abonelik_id IS NULL OR {ULKE_F})
        GROUP BY p.paket_id, p.ad, p.aciklama, p.seviye, p.aylik_ucret
        ORDER BY p.seviye""", f)
    for r in satirlar:
        r["buyume"] = round(100 * (r["donem_sonu"] - r["onceki"]) / r["onceki"], 1) if r["onceki"] else None
        r["tutundurma"] = round(100 * r["kalan"] / r["onceki"], 1) if r["onceki"] else None
        r["aylik_ucret"] = f_sayi(r["aylik_ucret"])
    return satirlar


def aylik_paket_gelir(f):
    """Dönemin son 8 ayı: ücretli paketlere göre tahsilat ve ay sonunda aktif abone sayısı."""
    satirlar = sorgu(f"""
        WITH aylar AS (
            SELECT CAST(DATEFROMPARTS(YEAR(@bit), MONTH(@bit), 1) AS DATE) AS ay, 0 AS n
            UNION ALL
            SELECT CAST(DATEADD(MONTH, -1, ay) AS DATE), n + 1 FROM aylar WHERE n < 7
        )
        SELECT CONVERT(CHAR(7), ay.ay, 120) AS ay,
               (SELECT COALESCE(SUM(o.tutar), 0) FROM odeme o
                  JOIN abonelik a  ON a.abonelik_id  = o.abonelik_id
                  JOIN kullanici u ON u.kullanici_id = a.kullanici_id
                  JOIN sehir s     ON s.sehir_id     = u.sehir_id
                  JOIN paket p     ON p.paket_id     = a.paket_id
                 WHERE o.durum = 'basarili' AND p.ad = N'Ekip' AND {ULKE_F}
                   AND o.odeme_tarihi >= ay.ay AND o.odeme_tarihi < DATEADD(MONTH, 1, ay.ay)) AS ekip,
               (SELECT COALESCE(SUM(o.tutar), 0) FROM odeme o
                  JOIN abonelik a  ON a.abonelik_id  = o.abonelik_id
                  JOIN kullanici u ON u.kullanici_id = a.kullanici_id
                  JOIN sehir s     ON s.sehir_id     = u.sehir_id
                  JOIN paket p     ON p.paket_id     = a.paket_id
                 WHERE o.durum = 'basarili' AND p.ad = N'Pro' AND {ULKE_F}
                   AND o.odeme_tarihi >= ay.ay AND o.odeme_tarihi < DATEADD(MONTH, 1, ay.ay)) AS pro,
               (SELECT COALESCE(SUM(o.tutar), 0) FROM odeme o
                  JOIN abonelik a  ON a.abonelik_id  = o.abonelik_id
                  JOIN kullanici u ON u.kullanici_id = a.kullanici_id
                  JOIN sehir s     ON s.sehir_id     = u.sehir_id
                  JOIN paket p     ON p.paket_id     = a.paket_id
                 WHERE o.durum = 'basarili' AND p.ad IN (N'Plus', N'Başlangıç') AND {ULKE_F}
                   AND o.odeme_tarihi >= ay.ay AND o.odeme_tarihi < DATEADD(MONTH, 1, ay.ay)) AS plus,
               (SELECT COUNT(*) FROM abonelik a
                  JOIN kullanici u ON u.kullanici_id = a.kullanici_id
                  JOIN sehir s     ON s.sehir_id     = u.sehir_id
                 WHERE {PAKET_F} AND {ULKE_F}
                   AND {AKTIF_AN.format(t='CASE WHEN DATEADD(DAY, -1, DATEADD(MONTH, 1, ay.ay)) < @bit THEN DATEADD(DAY, -1, DATEADD(MONTH, 1, ay.ay)) ELSE @bit END')}) AS abone
        FROM aylar ay
        ORDER BY ay.ay""", f)
    for r in satirlar:
        for k in ("ekip", "pro", "plus"):
            r[k] = f_sayi(r[k])
    return satirlar


def kpi_serileri(f):
    """Özet kartlarındaki küçük çizgiler: dönem sonundan geriye 8 adet 30 günlük pencere.
    Son eleman = son 30 gün. Değişim oranı son pencerenin bir öncekine göre farkıdır."""
    satirlar = sorgu(f"""
        WITH pencere AS (
            SELECT 0 AS n, CAST(DATEADD(DAY, -29, @bit) AS DATE) AS bas, CAST(@bit AS DATE) AS bit
            UNION ALL
            SELECT n + 1, CAST(DATEADD(DAY, -30, bas) AS DATE), CAST(DATEADD(DAY, -30, bit) AS DATE) FROM pencere WHERE n < 7
        )
        SELECT w.n,
               (SELECT COUNT(*) FROM abonelik a JOIN kullanici u ON u.kullanici_id = a.kullanici_id
                  JOIN sehir s ON s.sehir_id = u.sehir_id
                 WHERE {PAKET_F} AND {ULKE_F} AND {AKTIF_AN.format(t='w.bit')}) AS aktif_abone,
               (SELECT COUNT(*) FROM abonelik a JOIN paket p ON p.paket_id = a.paket_id
                  JOIN kullanici u ON u.kullanici_id = a.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
                 WHERE p.aylik_ucret > 0 AND {PAKET_F} AND {ULKE_F} AND {AKTIF_AN.format(t='w.bit')}) AS ucretli_abone,
               (SELECT COALESCE(SUM(o.tutar), 0) FROM odeme o JOIN abonelik a ON a.abonelik_id = o.abonelik_id
                  JOIN kullanici u ON u.kullanici_id = a.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
                 WHERE o.durum = 'basarili' AND o.odeme_tarihi BETWEEN w.bas AND w.bit
                   AND {PAKET_F} AND {ULKE_F}) AS gelir,
               (SELECT COUNT(DISTINCT k.kullanici_id) FROM kullanim_kaydi k
                  JOIN kullanici u ON u.kullanici_id = k.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
                 WHERE k.tarih BETWEEN w.bas AND w.bit AND {KULLANICI_PAKET_F} AND {ULKE_F}) AS aktif_kullanici,
               (SELECT COUNT(*) FROM iptal_kaydi i JOIN abonelik a ON a.abonelik_id = i.abonelik_id
                  JOIN kullanici u ON u.kullanici_id = a.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
                 WHERE i.iptal_tarihi BETWEEN w.bas AND w.bit AND {PAKET_F} AND {ULKE_F}) AS iptal,
               (SELECT COUNT(*) FROM destek_talebi d
                  JOIN kullanici u ON u.kullanici_id = d.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
                 WHERE CAST(d.olusturma_tarihi AS DATE) BETWEEN w.bas AND w.bit
                   AND {KULLANICI_PAKET_F} AND {ULKE_F}) AS talep
        FROM pencere w
        ORDER BY w.n DESC""", f)
    seriler = {}
    for anahtar in ("aktif_abone", "ucretli_abone", "gelir", "aktif_kullanici", "iptal", "talep"):
        dizi = [f_sayi(r[anahtar]) for r in satirlar]
        once, son = dizi[-2], dizi[-1]
        seriler[anahtar] = dict(dizi=dizi, degisim=round(100 * (son - once) / once, 1) if once else None)
    return seriler


def hareketler(f, adet=6):
    """Dönem sonuna kadarki en son abonelik hareketleri: yeni ücretli abonelik, paket değişikliği, iptal."""
    return sorgu(f"""
        SELECT TOP (@adet) * FROM (
            SELECT a.baslangic_tarihi AS tarih, 'yeni' AS tur, CONCAT(u.ad, N' ', u.soyad) AS kullanici,
                   COALESCE(o.ad, N'Bireysel') AS kurum, p.ad AS paket, NULL AS eski_paket,
                   CASE WHEN a.odeme_periyodu = 'yillik' THEN p.yillik_ucret ELSE p.aylik_ucret END AS tutar,
                   a.odeme_periyodu, ul.iso_kod
            FROM abonelik a JOIN paket p ON p.paket_id = a.paket_id
            JOIN kullanici u ON u.kullanici_id = a.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
            JOIN ulke ul ON ul.ulke_id = s.ulke_id LEFT JOIN organizasyon o ON o.organizasyon_id = u.organizasyon_id
            WHERE p.aylik_ucret > 0 AND a.baslangic_tarihi <= @bit AND {PAKET_F} AND {ULKE_F}
            UNION ALL
            SELECT pd.degisiklik_tarihi, pd.degisiklik_tipi, CONCAT(u.ad, N' ', u.soyad),
                   COALESCE(o.ad, N'Bireysel'), y.ad, e.ad, y.aylik_ucret - e.aylik_ucret, 'aylik', ul.iso_kod
            FROM paket_degisikligi pd JOIN abonelik a ON a.abonelik_id = pd.abonelik_id
            JOIN paket y ON y.paket_id = pd.yeni_paket_id JOIN paket e ON e.paket_id = pd.eski_paket_id
            JOIN kullanici u ON u.kullanici_id = a.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
            JOIN ulke ul ON ul.ulke_id = s.ulke_id LEFT JOIN organizasyon o ON o.organizasyon_id = u.organizasyon_id
            WHERE pd.degisiklik_tarihi <= @bit AND (@paket IS NULL OR pd.yeni_paket_id = @paket) AND {ULKE_F}
            UNION ALL
            SELECT i.iptal_tarihi, 'iptal', CONCAT(u.ad, N' ', u.soyad), COALESCE(o.ad, N'Bireysel'),
                   p.ad, NULL, -p.aylik_ucret, 'aylik', ul.iso_kod
            FROM iptal_kaydi i JOIN abonelik a ON a.abonelik_id = i.abonelik_id
            JOIN paket p ON p.paket_id = a.paket_id
            JOIN kullanici u ON u.kullanici_id = a.kullanici_id JOIN sehir s ON s.sehir_id = u.sehir_id
            JOIN ulke ul ON ul.ulke_id = s.ulke_id LEFT JOIN organizasyon o ON o.organizasyon_id = u.organizasyon_id
            WHERE i.iptal_tarihi <= @bit AND {PAKET_F} AND {ULKE_F}
        ) h
        ORDER BY tarih DESC, tur""", dict(f, adet=adet))


def hepsi(f):
    return dict(kpi=kpiler(f), yorunge=yorunge(f), aylik_gelir=aylik_gelir(f), kayit_iptal=kayit_iptal(f),
                model=model_kullanimi(f), iptal_nedenleri=iptal_nedenleri(f), ulke=ulke_dagilimi(f),
                kohort=kohort(f), paketler=paket_ozet(f), aylik_paket=aylik_paket_gelir(f),
                seriler=kpi_serileri(f), hareketler=hareketler(f))
