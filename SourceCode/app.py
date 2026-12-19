"""
Solea AI – Abonelik Yönetim Paneli (Flask + SQL Server)
=======================================================
Arayüz (React) frontend/ klasöründe geliştirilir ve derlenmiş hali static/app/ altındadır;
bu dosya hem o arayüzü sunar hem de arayüzün kullandığı JSON uç noktalarını (/api/...) sağlar.

Çalıştırma:
    pip install -r requirements.txt
    python app.py            ->  http://127.0.0.1:5000
Veritabanı bağlantı ayarları için db.py dosyasının başına bakın.

İş kuralları iki katmanda uygulanır:
  * Uygulama katmanı (bu dosya): zorunlu alanlar, tarih kontrolleri, durum geçişleri.
  * Veritabanı katmanı (01_schema.sql): PK/FK, UNIQUE, CHECK ve filtreli benzersiz indeksler.
Her iki katmanın reddettiği işlemler kullanıcıya Türkçe mesajla döner (HTTP 400).
"""
import csv
import io
import os
import re
from datetime import date
from pathlib import Path

from flask import Flask, Response, abort, jsonify, request, send_from_directory

import panel
from db import (CRUD, SORGU, BaglantiHatasi, IsKuraliHatasi, crud, json_uyumlu, katalog_calistir, sorgu,
                tek)
from sorgular import CRUD_SORGULARI, SELECT_SORGULARI

ARAYUZ = Path(__file__).resolve().parent / "static" / "app"
app = Flask(__name__, static_folder=None)
app.json.ensure_ascii = False
SAYFA_BOYU = 25
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$")
VERI_BASLANGIC = date(2025, 1, 1)


# ---------------------------------------------------------------- yardımcılar
def bugun():
    return date.today()


def girdi():
    """İstek gövdesi (JSON) ya da adres satırı parametreleri."""
    if request.method in ("POST", "PUT", "PATCH", "DELETE") and request.is_json:
        return request.get_json(silent=True) or {}
    return request.args


def arg(ad, tur=str, kaynak=None):
    """Değeri okur ve türüne çevirir; boşsa None döndürür."""
    v = (kaynak if kaynak is not None else girdi()).get(ad)
    if isinstance(v, str):
        v = v.strip()
    if v in ("", None):
        return None
    try:
        if tur is int:
            return int(v)
        if tur is float:
            return float(str(v).replace(",", "."))
        if tur is date:
            return date.fromisoformat(str(v)[:10])
        if tur is bool:
            return v in (True, "true", "1", "on", "evet", 1)
    except ValueError:
        raise IsKuraliHatasi(f"“{v}” geçerli bir değer değil ({ad}).")
    return v


def zorunlu(**alanlar):
    eksik = [ad for ad, v in alanlar.items() if v in (None, "")]
    if eksik:
        raise IsKuraliHatasi("Zorunlu alanları doldurun: " + ", ".join(eksik) + ".")


def temiz(satirlar):
    """Decimal ve tarihleri JSON'a uygun hale getirir."""
    if isinstance(satirlar, dict):
        return {k: temiz(v) for k, v in satirlar.items()}
    if isinstance(satirlar, list):
        return [temiz(s) for s in satirlar]
    return json_uyumlu(satirlar)


def liste(satirlar, sayfa):
    toplam = satirlar[0]["toplam"] if satirlar else 0
    for s in satirlar:
        s.pop("toplam", None)
    return jsonify(satirlar=temiz(satirlar), toplam=toplam, sayfa=sayfa, son=max(1, -(-toplam // SAYFA_BOYU)),
                   sayfa_boyu=SAYFA_BOYU)


def tamam(mesaj, **ek):
    return jsonify(mesaj=mesaj, **temiz(ek))


@app.errorhandler(IsKuraliHatasi)
def is_kurali(e):
    return jsonify(hata=str(e)), 400


@app.errorhandler(BaglantiHatasi)
def baglanti_hatasi(e):
    return jsonify(hata=str(e), baglanti=True), 503


# ---------------------------------------------------------------- arayüz dosyaları
@app.route("/")
@app.route("/<path:yol>")
def arayuz(yol="index.html"):
    if yol.startswith("api/"):
        abort(404)
    if (ARAYUZ / yol).is_file():
        return send_from_directory(ARAYUZ, yol)
    return send_from_directory(ARAYUZ, "index.html")


# ---------------------------------------------------------------- ortak listeler
@app.get("/api/secenekler")
def secenekler():
    return jsonify(temiz(dict(
        paketler=sorgu("SELECT paket_id, ad, satista_mi, aylik_ucret, yillik_ucret, seviye FROM paket ORDER BY seviye"),
        ulkeler=sorgu("SELECT ulke_id, ad, iso_kod FROM ulke ORDER BY ad"),
        sehirler=sorgu("SELECT s.sehir_id, s.ad, u.ad AS ulke FROM sehir s JOIN ulke u ON u.ulke_id = s.ulke_id "
                       "ORDER BY u.ad, s.ad"),
        yontemler=sorgu("SELECT yontem_id, ad FROM odeme_yontemi ORDER BY yontem_id"),
        nedenler=sorgu("SELECT neden_id, ad FROM iptal_nedeni ORDER BY neden_id"),
        organizasyonlar=sorgu("SELECT organizasyon_id, ad FROM organizasyon ORDER BY ad"),
        veri_araligi=tek("SELECT MIN(tarih) AS ilk, MAX(tarih) AS son FROM kullanim_kaydi"),
    )))


# ---------------------------------------------------------------- dashboard
@app.get("/api/dashboard")
def api_dashboard():
    f = dict(bas=arg("bas", date) or VERI_BASLANGIC, bit=arg("bit", date) or bugun(),
             paket=arg("paket", int), ulke=arg("ulke", int))
    if f["bas"] > f["bit"]:
        raise IsKuraliHatasi("Başlangıç tarihi bitiş tarihinden sonra olamaz.")
    return jsonify(temiz(panel.hepsi(f)))


# ---------------------------------------------------------------- kullanıcılar
@app.get("/api/kullanicilar")
def kullanicilar():
    f = dict(q=arg("q"), paket=arg("paket", int), ulke=arg("ulke", int), durum=arg("durum"),
             ogrenci=arg("ogrenci"), sayfa=arg("sayfa", int) or 1)
    satirlar = sorgu("""
        SELECT u.kullanici_id, u.ad, u.soyad, u.eposta, s.ad AS sehir, ul.ad AS ulke, ul.iso_kod,
               u.kayit_tarihi, u.hesap_durumu, u.ogrenci_mi, aa.paket, aa.paket_id, aa.aylik_gelir_katkisi AS aylik_tutar,
               o.ad AS organizasyon, son.son_kullanim,
               CASE WHEN p.aylik_token_kotasi > 0
                    THEN CAST(100.0 * COALESCE(ay.token, 0) / p.aylik_token_kotasi AS DECIMAL(6,1)) END AS kota_yuzde,
               COUNT(*) OVER () AS toplam
        FROM   kullanici u
        JOIN   sehir s  ON s.sehir_id = u.sehir_id
        JOIN   ulke ul  ON ul.ulke_id = s.ulke_id
        LEFT JOIN v_aktif_abonelikler aa ON aa.kullanici_id = u.kullanici_id
        LEFT JOIN paket p ON p.paket_id = aa.paket_id
        LEFT JOIN organizasyon o ON o.organizasyon_id = u.organizasyon_id
        OUTER APPLY (SELECT MAX(k.tarih) AS son_kullanim FROM kullanim_kaydi k
                     WHERE k.kullanici_id = u.kullanici_id) son
        OUTER APPLY (SELECT SUM(k.girdi_token + k.cikti_token) AS token FROM kullanim_kaydi k
                     WHERE k.kullanici_id = u.kullanici_id
                       AND k.tarih >= DATEFROMPARTS(YEAR(son.son_kullanim), MONTH(son.son_kullanim), 1)) ay
        WHERE  (@q IS NULL OR CONCAT(u.ad, N' ', u.soyad) LIKE N'%' + @q + N'%' OR u.eposta LIKE N'%' + @q + N'%')
          AND  (@paket IS NULL OR aa.paket_id = @paket)
          AND  (@ulke IS NULL OR ul.ulke_id = @ulke)
          AND  (@durum IS NULL OR u.hesap_durumu = @durum)
          AND  (@ogrenci IS NULL OR u.ogrenci_mi = CASE WHEN @ogrenci = 'evet' THEN 1 ELSE 0 END)
        ORDER BY u.kayit_tarihi DESC, u.kullanici_id DESC
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY""",
        dict(f, limit=SAYFA_BOYU, offset=(f["sayfa"] - 1) * SAYFA_BOYU))
    return liste(satirlar, f["sayfa"])


@app.post("/api/kullanicilar")
def kullanici_ekle():
    p = dict(ad=arg("ad"), soyad=arg("soyad"), eposta=arg("eposta"), sehir_id=arg("sehir_id", int),
             organizasyon_id=arg("organizasyon_id", int), ogrenci_mi=bool(arg("ogrenci_mi", bool)))
    zorunlu(ad=p["ad"], soyad=p["soyad"], **{"e-posta": p["eposta"]}, şehir=p["sehir_id"])
    if not EMAIL_RE.match(p["eposta"]):
        raise IsKuraliHatasi("E-posta adresi geçerli değil. ornek@alanadi.com biçiminde yazın.")
    _, donen = crud("I1", p)
    return tamam(f"{p['ad']} {p['soyad']} eklendi. Şimdi bir abonelik başlatabilirsiniz.",
                 kullanici_id=donen["kullanici_id"])


@app.get("/api/kullanicilar/<int:kid>")
def kullanici_detay(kid):
    u = tek("""
        SELECT u.*, s.ad AS sehir, ul.ad AS ulke, ul.iso_kod, o.ad AS organizasyon
        FROM kullanici u JOIN sehir s ON s.sehir_id = u.sehir_id JOIN ulke ul ON ul.ulke_id = s.ulke_id
        LEFT JOIN organizasyon o ON o.organizasyon_id = u.organizasyon_id
        WHERE u.kullanici_id = @k""", dict(k=kid))
    if not u:
        raise IsKuraliHatasi("Kullanıcı bulunamadı.")
    k = dict(k=kid)
    abonelikler = sorgu("""
        SELECT a.*, p.ad AS paket, n.ad AS iptal_nedeni, i.iptal_tarihi, i.geri_bildirim,
               (SELECT COALESCE(SUM(tutar), 0) FROM odeme o WHERE o.abonelik_id = a.abonelik_id
                AND o.durum = 'basarili') AS odenen
        FROM abonelik a JOIN paket p ON p.paket_id = a.paket_id
        LEFT JOIN iptal_kaydi i ON i.abonelik_id = a.abonelik_id
        LEFT JOIN iptal_nedeni n ON n.neden_id = i.neden_id
        WHERE a.kullanici_id = @k ORDER BY a.baslangic_tarihi DESC, a.abonelik_id DESC""", k)
    return jsonify(temiz(dict(
        kullanici=u,
        abonelikler=abonelikler,
        degisiklikler=sorgu("""
            SELECT pd.*, e.ad AS eski, y.ad AS yeni FROM paket_degisikligi pd
            JOIN abonelik a ON a.abonelik_id = pd.abonelik_id JOIN paket e ON e.paket_id = pd.eski_paket_id
            JOIN paket y ON y.paket_id = pd.yeni_paket_id
            WHERE a.kullanici_id = @k ORDER BY pd.degisiklik_tarihi DESC""", k),
        odemeler=sorgu("""
            SELECT TOP (24) o.*, y.ad AS yontem, p.ad AS paket
            FROM odeme o JOIN odeme_yontemi y ON y.yontem_id = o.yontem_id
            JOIN abonelik a ON a.abonelik_id = o.abonelik_id JOIN paket p ON p.paket_id = a.paket_id
            WHERE a.kullanici_id = @k ORDER BY o.odeme_tarihi DESC, o.odeme_id DESC""", k),
        kullanim=sorgu("""
            SELECT CONVERT(CHAR(7), k.tarih, 120) AS ay, m.ad AS model, SUM(k.girdi_token + k.cikti_token) AS token
            FROM kullanim_kaydi k JOIN ai_model m ON m.model_id = k.model_id
            WHERE k.kullanici_id = @k
            GROUP BY CONVERT(CHAR(7), k.tarih, 120), m.ad ORDER BY ay""", k),
        ozet=tek("""
            SELECT COUNT(*) AS kayit, COALESCE(SUM(istek_sayisi), 0) AS istek,
                   COALESCE(SUM(girdi_token + cikti_token), 0) AS token, MIN(tarih) AS ilk, MAX(tarih) AS son
            FROM kullanim_kaydi WHERE kullanici_id = @k""", k),
        talepler=sorgu("SELECT * FROM destek_talebi WHERE kullanici_id = @k ORDER BY olusturma_tarihi DESC", k),
    )))


@app.post("/api/kullanicilar/<int:kid>/durum")
def kullanici_durum(kid):
    durum = arg("hesap_durumu")
    if durum not in ("aktif", "askida", "kapali"):
        raise IsKuraliHatasi("Geçersiz hesap durumu.")
    if durum == "kapali" and tek("SELECT 1 AS var FROM abonelik WHERE kullanici_id = @k AND durum = 'aktif'",
                                 dict(k=kid)):
        raise IsKuraliHatasi("Aktif aboneliği olan hesap kapatılamaz. Önce aboneliği iptal edin.")
    crud("U5", dict(kullanici_id=kid, hesap_durumu=durum))
    return tamam({"aktif": "Hesap aktifleştirildi.", "askida": "Hesap askıya alındı.",
                  "kapali": "Hesap kapatıldı."}[durum])


@app.delete("/api/kullanicilar/<int:kid>")
def kullanici_sil(kid):
    etk, _ = crud("D6", dict(kullanici_id=kid))
    if not etk[0]:
        raise IsKuraliHatasi("Kullanıcı bulunamadı.")
    return tamam("Kullanıcı silindi.")


@app.post("/api/kullanicilar/<int:kid>/kullanim-arsivle")
def kullanim_arsivle(kid):
    t = arg("tarih", date)
    zorunlu(tarih=t)
    etk, _ = crud("D4", dict(kullanici_id=kid, tarih=t))
    return tamam(f"{t:%d.%m.%Y} öncesine ait {etk[0]} kullanım kaydı silindi.")


# ---------------------------------------------------------------- abonelikler
@app.get("/api/abonelikler")
def abonelikler():
    f = dict(q=arg("q"), paket=arg("paket", int), durum=arg("durum"), periyot=arg("periyot"),
             bas=arg("bas", date), bit=arg("bit", date), sayfa=arg("sayfa", int) or 1)
    satirlar = sorgu("""
        SELECT a.*, p.ad AS paket, CONCAT(u.ad, N' ', u.soyad) AS kullanici, u.eposta, ul.iso_kod,
               (SELECT COALESCE(SUM(o.tutar), 0) FROM odeme o
                WHERE o.abonelik_id = a.abonelik_id AND o.durum = 'basarili') AS odenen,
               n.ad AS iptal_nedeni,
               COUNT(*) OVER () AS toplam
        FROM   abonelik a
        JOIN   paket p     ON p.paket_id     = a.paket_id
        JOIN   kullanici u ON u.kullanici_id = a.kullanici_id
        JOIN   sehir s     ON s.sehir_id     = u.sehir_id
        JOIN   ulke ul     ON ul.ulke_id     = s.ulke_id
        LEFT JOIN iptal_kaydi i ON i.abonelik_id = a.abonelik_id
        LEFT JOIN iptal_nedeni n ON n.neden_id = i.neden_id
        WHERE  (@q IS NULL OR CONCAT(u.ad, N' ', u.soyad) LIKE N'%' + @q + N'%' OR u.eposta LIKE N'%' + @q + N'%')
          AND  (@paket IS NULL OR a.paket_id = @paket)
          AND  (@durum IS NULL OR a.durum = @durum)
          AND  (@periyot IS NULL OR a.odeme_periyodu = @periyot)
          AND  (@bas IS NULL OR a.baslangic_tarihi >= @bas)
          AND  (@bit IS NULL OR a.baslangic_tarihi <= @bit)
        ORDER BY a.baslangic_tarihi DESC, a.abonelik_id DESC
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY""",
        dict(f, limit=SAYFA_BOYU, offset=(f["sayfa"] - 1) * SAYFA_BOYU))
    return liste(satirlar, f["sayfa"])


@app.post("/api/abonelikler")
def abonelik_ekle():
    p = dict(kullanici_id=arg("kullanici_id", int), paket_id=arg("paket_id", int),
             odeme_periyodu=arg("odeme_periyodu") or "aylik", baslangic_tarihi=arg("baslangic_tarihi", date) or bugun())
    zorunlu(kullanıcı=p["kullanici_id"], paket=p["paket_id"])
    u = tek("SELECT kayit_tarihi, hesap_durumu FROM kullanici WHERE kullanici_id = @k", dict(k=p["kullanici_id"]))
    if not u:
        raise IsKuraliHatasi("Kullanıcı bulunamadı.")
    if u["hesap_durumu"] != "aktif":
        raise IsKuraliHatasi("Askıdaki veya kapalı hesaba abonelik başlatılamaz. Önce hesabı aktifleştirin.")
    if p["baslangic_tarihi"] < u["kayit_tarihi"]:
        raise IsKuraliHatasi("Abonelik, kullanıcının kayıt tarihinden önce başlayamaz.")
    if p["baslangic_tarihi"] > bugun():
        raise IsKuraliHatasi("Abonelik başlangıcı ileri bir tarih olamaz.")
    paket = tek("SELECT satista_mi FROM paket WHERE paket_id = @p", dict(p=p["paket_id"]))
    if not paket or not paket["satista_mi"]:
        raise IsKuraliHatasi("Bu paket artık satışta değil. Satıştaki bir paket seçin.")
    crud("I2", p)
    return tamam("Abonelik başlatıldı.")


@app.post("/api/abonelikler/<int:aid>/paket")
def abonelik_paket(aid):
    yeni = arg("yeni_paket_id", int)
    zorunlu(**{"yeni paket": yeni})
    a = tek("SELECT a.*, p.ad FROM abonelik a JOIN paket p ON p.paket_id = a.paket_id WHERE a.abonelik_id = @a",
            dict(a=aid))
    if not a or a["durum"] != "aktif":
        raise IsKuraliHatasi("Yalnızca aktif aboneliğin paketi değiştirilebilir.")
    if a["paket_id"] == yeni:
        raise IsKuraliHatasi("Abonelik zaten bu pakette. Farklı bir paket seçin.")
    crud("U1", dict(abonelik_id=aid, yeni_paket_id=yeni, tarih=bugun()))
    return tamam("Paket değiştirildi ve geçmişe kaydedildi.")


@app.post("/api/abonelikler/<int:aid>/iptal")
def abonelik_iptal(aid):
    p = dict(abonelik_id=aid, neden_id=arg("neden_id", int), geri_bildirim=arg("geri_bildirim"), tarih=bugun())
    zorunlu(**{"iptal nedeni": p["neden_id"]})
    a = tek("SELECT kullanici_id, durum FROM abonelik WHERE abonelik_id = @a", dict(a=aid))
    if not a or a["durum"] != "aktif":
        raise IsKuraliHatasi("Yalnızca aktif abonelik iptal edilebilir.")
    crud("U2", p)
    return tamam("Abonelik iptal edildi.")


# ---------------------------------------------------------------- ödemeler
@app.get("/api/odemeler")
def odemeler():
    f = dict(durum=arg("durum"), yontem=arg("yontem", int), paket=arg("paket", int), bas=arg("bas", date),
             bit=arg("bit", date), min=arg("min", float), max=arg("max", float), q=arg("q"),
             sayfa=arg("sayfa", int) or 1)
    satirlar = sorgu("""
        SELECT o.*, y.ad AS yontem, p.ad AS paket, u.kullanici_id, CONCAT(u.ad, N' ', u.soyad) AS kullanici,
               ul.iso_kod,
               COUNT(*) OVER () AS toplam,
               SUM(CASE WHEN o.durum = 'basarili' THEN o.tutar END) OVER () AS toplam_tutar
        FROM   odeme o
        JOIN   odeme_yontemi y ON y.yontem_id    = o.yontem_id
        JOIN   abonelik a      ON a.abonelik_id  = o.abonelik_id
        JOIN   paket p         ON p.paket_id     = a.paket_id
        JOIN   kullanici u     ON u.kullanici_id = a.kullanici_id
        JOIN   sehir s         ON s.sehir_id     = u.sehir_id
        JOIN   ulke ul         ON ul.ulke_id     = s.ulke_id
        WHERE  (@durum IS NULL OR o.durum = @durum)
          AND  (@yontem IS NULL OR o.yontem_id = @yontem)
          AND  (@paket IS NULL OR a.paket_id = @paket)
          AND  (@bas IS NULL OR o.odeme_tarihi >= @bas)
          AND  (@bit IS NULL OR o.odeme_tarihi <= @bit)
          AND  (@min IS NULL OR o.tutar >= @min)
          AND  (@max IS NULL OR o.tutar <= @max)
          AND  (@q IS NULL OR CONCAT(u.ad, N' ', u.soyad) LIKE N'%' + @q + N'%' OR u.eposta LIKE N'%' + @q + N'%')
        ORDER BY o.odeme_tarihi DESC, o.odeme_id DESC
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY""",
        dict(f, limit=SAYFA_BOYU, offset=(f["sayfa"] - 1) * SAYFA_BOYU))
    toplam_tutar = satirlar[0]["toplam_tutar"] if satirlar else 0
    for s in satirlar:
        s.pop("toplam_tutar", None)
    yanit = liste(satirlar, f["sayfa"]).get_json()
    yanit["toplam_tutar"] = json_uyumlu(toplam_tutar or 0)
    return jsonify(yanit)


@app.post("/api/odemeler")
def odeme_ekle():
    p = dict(abonelik_id=arg("abonelik_id", int), yontem_id=arg("yontem_id", int), tutar=arg("tutar", float),
             odeme_tarihi=arg("odeme_tarihi", date) or bugun(), donem_baslangic=arg("donem_baslangic", date),
             donem_bitis=arg("donem_bitis", date), durum=arg("durum") or "basarili")
    zorunlu(abonelik=p["abonelik_id"], yöntem=p["yontem_id"], tutar=p["tutar"],
            **{"dönem başlangıcı": p["donem_baslangic"], "dönem bitişi": p["donem_bitis"]})
    if p["odeme_tarihi"] > bugun():
        raise IsKuraliHatasi("Ödeme tarihi ileri bir tarih olamaz.")
    a = tek("SELECT a.durum, a.kullanici_id, a.baslangic_tarihi, p.aylik_ucret FROM abonelik a "
            "JOIN paket p ON p.paket_id = a.paket_id WHERE a.abonelik_id = @a", dict(a=p["abonelik_id"]))
    if not a:
        raise IsKuraliHatasi(f"{p['abonelik_id']} numaralı abonelik bulunamadı.")
    if a["aylik_ucret"] == 0:
        raise IsKuraliHatasi("Ücretsiz pakete ödeme kaydedilemez.")
    if a["durum"] != "aktif" and p["durum"] == "basarili":
        raise IsKuraliHatasi("İptal edilmiş ya da sona ermiş aboneliğe yeni tahsilat yapılamaz.")
    if p["donem_baslangic"] < a["baslangic_tarihi"]:
        raise IsKuraliHatasi("Ödeme dönemi, abonelik başlangıcından önce olamaz.")
    if (p["donem_baslangic"] - p["odeme_tarihi"]).days > 31:
        raise IsKuraliHatasi("Bir dönemin ödemesi en fazla bir ay önceden alınabilir.")
    crud("I3", p)
    return tamam("Ödeme kaydedildi.")


@app.delete("/api/odemeler/<int:oid>")
def odeme_sil(oid):
    etk, _ = crud("D3", dict(odeme_id=oid))
    if etk[0] == 0:
        raise IsKuraliHatasi("Yalnızca başarısız ödeme kayıtları silinebilir; başarılı ödemeler muhasebe için saklanır.")
    return tamam("Başarısız ödeme kaydı silindi.")


# ---------------------------------------------------------------- paketler ve modeller
@app.get("/api/paketler")
def paketler():
    paket = sorgu("""
        SELECT p.*,
               (SELECT COUNT(*) FROM abonelik a WHERE a.paket_id = p.paket_id AND a.durum = 'aktif') AS aktif_abone,
               (SELECT COALESCE(SUM(aa.aylik_gelir_katkisi), 0) FROM v_aktif_abonelikler aa
                 WHERE aa.paket_id = p.paket_id) AS mrr
        FROM paket p ORDER BY p.seviye""")
    ozellikler = sorgu("SELECT * FROM ozellik ORDER BY ozellik_id")
    po = {(r["paket_id"], r["ozellik_id"]) for r in sorgu("SELECT paket_id, ozellik_id FROM paket_ozellik")}
    pm = sorgu("SELECT pm.paket_id, m.model_id, m.ad, m.aktif_mi FROM paket_model pm "
               "JOIN ai_model m ON m.model_id = pm.model_id ORDER BY m.model_id")
    for p in paket:
        p["ozellikler"] = [o for o in ozellikler if (p["paket_id"], o["ozellik_id"]) in po]
        p["eksik_ozellikler"] = [o for o in ozellikler if (p["paket_id"], o["ozellik_id"]) not in po]
        p["modeller"] = [m for m in pm if m["paket_id"] == p["paket_id"]]
    modeller = sorgu("""
        SELECT m.*, (SELECT COUNT(*) FROM paket_model pm WHERE pm.model_id = m.model_id) AS paket_sayisi
        FROM ai_model m ORDER BY m.model_id""")
    return jsonify(temiz(dict(paketler=paket, modeller=modeller)))


@app.post("/api/paketler/<int:pid>/fiyat")
def paket_fiyat(pid):
    p = dict(paket_id=pid, aylik_ucret=arg("aylik_ucret", float), yillik_ucret=arg("yillik_ucret", float))
    zorunlu(**{"aylık ücret": p["aylik_ucret"], "yıllık ücret": p["yillik_ucret"]})
    if p["aylik_ucret"] < 0 or p["yillik_ucret"] < 0:
        raise IsKuraliHatasi("Ücret negatif olamaz.")
    if p["yillik_ucret"] > p["aylik_ucret"] * 12:
        raise IsKuraliHatasi("Yıllık ücret, 12 aylık ücretin toplamından fazla olamaz.")
    crud("U4", p)
    return tamam("Fiyat güncellendi. Yeni fiyat bir sonraki ödeme döneminden itibaren geçerli.")


@app.post("/api/paketler/<int:pid>/ozellik")
def paket_ozellik_ekle(pid):
    oid = arg("ozellik_id", int)
    zorunlu(özellik=oid)
    crud("I5", dict(paket_id=pid, ozellik_id=oid))
    return tamam("Özellik pakete eklendi.")


@app.delete("/api/paketler/<int:pid>/ozellik/<int:oid>")
def paket_ozellik_sil(pid, oid):
    crud("D1", dict(paket_id=pid, ozellik_id=oid))
    return tamam("Özellik paketten kaldırıldı.")


@app.delete("/api/modeller/<int:mid>/paketler")
def model_kaldir(mid):
    etk, _ = crud("D5", dict(model_id=mid))
    if etk[0] == 0:
        raise IsKuraliHatasi("Yalnızca emekliye ayrılmış (aktif olmayan) modeller paketlerden kaldırılabilir.")
    return tamam(f"Model {etk[0]} paketten kaldırıldı.")


# ---------------------------------------------------------------- destek talepleri
@app.get("/api/destek")
def destek():
    f = dict(q=arg("q"), durum=arg("durum"), kategori=arg("kategori"), oncelik=arg("oncelik"),
             bas=arg("bas", date), bit=arg("bit", date), sayfa=arg("sayfa", int) or 1)
    satirlar = sorgu("""
        SELECT d.*, CONCAT(u.ad, N' ', u.soyad) AS kullanici, u.eposta, aa.paket,
               DATEDIFF(MINUTE, d.olusturma_tarihi, COALESCE(d.kapanis_tarihi, SYSDATETIME())) / 60 AS saat,
               COUNT(*) OVER () AS toplam
        FROM   destek_talebi d
        JOIN   kullanici u ON u.kullanici_id = d.kullanici_id
        LEFT JOIN v_aktif_abonelikler aa ON aa.kullanici_id = u.kullanici_id
        WHERE  (@q IS NULL OR d.konu LIKE N'%' + @q + N'%' OR CONCAT(u.ad, N' ', u.soyad) LIKE N'%' + @q + N'%')
          AND  (@durum IS NULL OR d.durum = @durum)
          AND  (@kategori IS NULL OR d.kategori = @kategori)
          AND  (@oncelik IS NULL OR d.oncelik = @oncelik)
          AND  (@bas IS NULL OR d.olusturma_tarihi >= @bas)
          AND  (@bit IS NULL OR d.olusturma_tarihi < DATEADD(DAY, 1, @bit))
        ORDER BY CASE WHEN d.durum = 'cozuldu' THEN 1 ELSE 0 END, d.olusturma_tarihi DESC
        OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY""",
        dict(f, limit=SAYFA_BOYU, offset=(f["sayfa"] - 1) * SAYFA_BOYU))
    return liste(satirlar, f["sayfa"])


@app.post("/api/destek")
def destek_ekle():
    eposta = arg("eposta")
    p = dict(kategori=arg("kategori"), konu=arg("konu"), oncelik=arg("oncelik") or "normal")
    zorunlu(**{"kullanıcı e-postası": eposta}, kategori=p["kategori"], konu=p["konu"])
    u = tek("SELECT kullanici_id FROM kullanici WHERE eposta = LOWER(@e)", dict(e=eposta))
    if not u:
        raise IsKuraliHatasi(f"{eposta} adresiyle kayıtlı kullanıcı bulunamadı.")
    crud("I4", dict(p, kullanici_id=u["kullanici_id"]))
    return tamam("Destek talebi oluşturuldu.")


@app.post("/api/destek/<int:tid>/coz")
def destek_coz(tid):
    etk, _ = crud("U3", dict(talep_id=tid))
    return tamam("Talep çözüldü olarak kapatıldı." if etk[0] else "Talep zaten çözülmüştü.")


@app.delete("/api/destek/<int:tid>")
def destek_sil(tid):
    crud("D2", dict(talep_id=tid))
    return tamam("Talep silindi.")


# ---------------------------------------------------------------- veri aktarımı ve dışa aktarma
@app.get("/api/veri")
def veri():
    return jsonify(temiz(dict(
        aktarimlar=sorgu("SELECT * FROM veri_aktarimi ORDER BY aktarim_id"),
        tablolar=sorgu("""
            SELECT t.name AS tablo, SUM(p.rows) AS kayit
            FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
            GROUP BY t.name ORDER BY kayit DESC"""),
    )))


@app.get("/api/disa-aktar")
def disa_aktar():
    """Aktif abonelikleri (v_aktif_abonelikler) CSV ya da JSON olarak indirir; paket filtresi uygulanabilir."""
    paket = arg("paket", int)
    satirlar = temiz(sorgu("""
        SELECT abonelik_id, kullanici_id, kullanici, paket, odeme_periyodu, baslangic_tarihi,
               sehir, ulke, bolge, ogrenci_mi, aylik_gelir_katkisi
        FROM v_aktif_abonelikler WHERE (@paket IS NULL OR paket_id = @paket)
        ORDER BY abonelik_id""", dict(paket=paket)))
    if arg("format") == "json":
        return Response(app.json.dumps(satirlar, indent=2), mimetype="application/json",
                        headers={"Content-Disposition": "attachment; filename=solea-aktif-abonelikler.json"})
    tampon = io.StringIO()
    if satirlar:
        w = csv.DictWriter(tampon, fieldnames=list(satirlar[0].keys()), delimiter=";")
        w.writeheader()
        w.writerows(satirlar)
    return Response("﻿" + tampon.getvalue(), mimetype="text/csv; charset=utf-8",
                    headers={"Content-Disposition": "attachment; filename=solea-aktif-abonelikler.csv"})


# ---------------------------------------------------------------- SQL sorgu paneli
@app.get("/api/sorgular")
def sorgu_katalogu():
    return jsonify(select=[{k: s[k] for k in ("no", "ad", "amac", "teknikler", "ileri", "parametreler", "sql")}
                           for s in SELECT_SORGULARI],
                   crud=[{k: c[k] for k in ("kod", "tur", "ad", "ekran", "sql")} for c in CRUD_SORGULARI])


@app.post("/api/sorgu/<int:no>")
def api_sorgu(no):
    if no not in SORGU:
        abort(404)
    gelen = request.get_json(silent=True) or {}
    params = {}
    for p in SORGU[no]["parametreler"]:
        v = str(gelen.get(p["ad"], "")).strip()
        if v == "":
            raise IsKuraliHatasi(f"“{p['etiket']}” alanını doldurun.")
        try:
            if p["tur"] == "date":
                params[p["ad"]] = date.fromisoformat(v)
            elif p["tur"] == "number":
                params[p["ad"]] = float(v.replace(",", "."))
            else:
                params[p["ad"]] = v
        except ValueError:
            raise IsKuraliHatasi(f"“{p['etiket']}” için geçerli bir değer girin.")
    kolonlar, satirlar, ms = katalog_calistir(no, params)
    return jsonify(kolonlar=kolonlar, satirlar=[[json_uyumlu(r[k]) for k in kolonlar] for r in satirlar[:500]],
                   kayit_sayisi=len(satirlar), sure_ms=ms, kirpildi=len(satirlar) > 500)


if __name__ == "__main__":
    if not (ARAYUZ / "index.html").is_file():
        print("Uyarı: static/app/index.html bulunamadı. Arayüzü derlemek için: cd frontend && npm install && npm run build")
    print("Solea AI paneli: http://127.0.0.1:5000")
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1", port=int(os.environ.get("PORT", 5000)))
