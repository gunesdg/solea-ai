#!/usr/bin/env python3
"""
Uygulama üzerinden CRUD ve iş kuralı testleri (Flask test istemcisi, gerçek SQL Server).
Her senaryo: numara, amaç, işlem, beklenen sonuç (ok / hata). Gerçekleşen sonuç ve
uygulamanın verdiği mesaj yazdırılır; sonuçlar Data/test_sonuclari.md dosyasına kaydedilir
(rapordaki test tablosu için). Test sırasında oluşturulan kayıtlar sonunda silinir.

Çalıştırma: python Scripts/test_uygulama.py
"""
import os
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "SourceCode"))
from app import app  # noqa: E402
import db  # noqa: E402

c = app.test_client()
BUGUN = date.today()
E = "test.senaryo@example.com"
sonuclar = []


def senaryo(amac, yol, govde, beklenen, yontem="POST"):
    r = c.open(yol, method=yontem, json=govde)
    j = r.get_json(silent=True) or {}
    tur = "ok" if r.status_code == 200 else "hata"
    mesaj = j.get("mesaj") or j.get("hata") or f"HTTP {r.status_code}"
    basarili = tur == beklenen and r.status_code in (200, 400)
    sonuclar.append(dict(no=len(sonuclar) + 1, amac=amac, islem=f"{yontem} {yol}", beklenen=beklenen,
                         gerceklesen=tur, mesaj=mesaj, durum="Başarılı" if basarili else "Başarısız"))
    print(f"{'OK ' if basarili else '!! '}{len(sonuclar):>2}. {amac:58s} -> {tur}: {mesaj}")


def tekil(sql, **p):
    r = db.tek(sql, p)
    return list(r.values())[0] if r else None


# Önceki yarım kalmış bir testten kalan kayıtları temizle
eski = tekil("SELECT kullanici_id FROM kullanici WHERE eposta = @e", e=E)


def temizle(uid):
    conn = db.baglan()
    cur = conn.cursor()
    for sql in ["DELETE FROM odeme WHERE abonelik_id IN (SELECT abonelik_id FROM abonelik WHERE kullanici_id = ?)",
                "DELETE FROM paket_degisikligi WHERE abonelik_id IN (SELECT abonelik_id FROM abonelik WHERE kullanici_id = ?)",
                "DELETE FROM abonelik WHERE kullanici_id = ?",
                "DELETE FROM kullanici WHERE kullanici_id = ?"]:
        cur.execute(sql, uid)
    conn.commit()
    conn.close()


if eski:
    temizle(eski)

# ---------------------------------------------------------------- kullanıcı
senaryo("Geçerli bilgilerle kullanıcı ekleme", "/api/kullanicilar",
        dict(ad="Test", soyad="Senaryo", eposta=E, sehir_id=1), "ok")
uid = tekil("SELECT kullanici_id FROM kullanici WHERE eposta = @e", e=E)
senaryo("Aynı e-postayla ikinci kullanıcı (büyük harfle) engellenir", "/api/kullanicilar",
        dict(ad="Test", soyad="İki", eposta=E.upper(), sehir_id=1), "hata")
senaryo("Zorunlu alan (ad) boş bırakılamaz", "/api/kullanicilar",
        dict(ad="", soyad="X", eposta="bos.ad@example.com", sehir_id=1), "hata")
senaryo("Geçersiz e-posta biçimi reddedilir", "/api/kullanicilar",
        dict(ad="A", soyad="X", eposta="bozuk@", sehir_id=1), "hata")
# ---------------------------------------------------------------- abonelik
senaryo("Satıştan kalkmış pakete abonelik başlatılamaz", "/api/abonelikler",
        dict(kullanici_id=uid, paket_id=2), "hata")
senaryo("Abonelik kayıt tarihinden önce başlayamaz", "/api/abonelikler",
        dict(kullanici_id=uid, paket_id=3, baslangic_tarihi="2020-01-01"), "hata")
senaryo("İleri tarihli abonelik başlatılamaz", "/api/abonelikler",
        dict(kullanici_id=uid, paket_id=3, baslangic_tarihi="2099-01-01"), "hata")
senaryo("Plus aboneliği başlatma", "/api/abonelikler", dict(kullanici_id=uid, paket_id=3), "ok")
senaryo("İkinci aktif abonelik engellenir (filtreli benzersiz indeks)", "/api/abonelikler",
        dict(kullanici_id=uid, paket_id=4), "hata")
aid = tekil("SELECT abonelik_id FROM abonelik WHERE kullanici_id = @u AND durum = 'aktif'", u=uid)
senaryo("Aynı pakete geçiş engellenir", f"/api/abonelikler/{aid}/paket", dict(yeni_paket_id=3), "hata")
senaryo("Plus'tan Pro'ya yükseltme (geçmişe kaydedilir)", f"/api/abonelikler/{aid}/paket", dict(yeni_paket_id=4), "ok")
# ---------------------------------------------------------------- ödeme
ay_sonra = (BUGUN + timedelta(days=31)).isoformat()
senaryo("Negatif ödeme tutarı reddedilir", "/api/odemeler",
        dict(abonelik_id=aid, yontem_id=1, tutar=-5, donem_baslangic=BUGUN.isoformat(), donem_bitis=ay_sonra), "hata")
senaryo("Dönem bitişi başlangıçtan önce olamaz", "/api/odemeler",
        dict(abonelik_id=aid, yontem_id=1, tutar=999, donem_baslangic=BUGUN.isoformat(), donem_bitis="2020-01-01"), "hata")
senaryo("İleri tarihli ödeme kaydedilemez", "/api/odemeler",
        dict(abonelik_id=aid, yontem_id=1, tutar=999, odeme_tarihi="2099-01-01", donem_baslangic=BUGUN.isoformat(),
             donem_bitis=ay_sonra), "hata")
senaryo("Geçerli ödeme kaydı", "/api/odemeler",
        dict(abonelik_id=aid, yontem_id=1, tutar=999, donem_baslangic=BUGUN.isoformat(), donem_bitis=ay_sonra), "ok")
senaryo("Aynı dönem iki kez tahsil edilemez", "/api/odemeler",
        dict(abonelik_id=aid, yontem_id=1, tutar=999, donem_baslangic=BUGUN.isoformat(), donem_bitis=ay_sonra), "hata")
senaryo("Bir aydan daha ileri dönemin ödemesi alınamaz", "/api/odemeler",
        dict(abonelik_id=aid, yontem_id=2, tutar=999, durum="basarisiz",
             donem_baslangic=(BUGUN + timedelta(days=60)).isoformat(),
             donem_bitis=(BUGUN + timedelta(days=90)).isoformat()), "hata")
oid = tekil("SELECT MAX(odeme_id) FROM odeme WHERE abonelik_id = @a AND durum = 'basarili'", a=aid)
senaryo("Başarılı ödeme silinemez", f"/api/odemeler/{oid}", {}, "hata", "DELETE")
# ---------------------------------------------------------------- ilişkisel bütünlük
senaryo("Aktif aboneliği olan hesap kapatılamaz", f"/api/kullanicilar/{uid}/durum", dict(hesap_durumu="kapali"), "hata")
senaryo("Aboneliği olan kullanıcı silinemez (FK)", f"/api/kullanicilar/{uid}", {}, "hata", "DELETE")
# ---------------------------------------------------------------- destek
senaryo("Olmayan kullanıcıya destek talebi açılamaz", "/api/destek",
        dict(eposta="olmayan@example.com", kategori="teknik", konu="x"), "hata")
senaryo("Destek talebi oluşturma", "/api/destek", dict(eposta=E, kategori="teknik", konu="Uygulama yavaş"), "ok")
tid = tekil("SELECT MAX(talep_id) FROM destek_talebi WHERE kullanici_id = @u", u=uid)
senaryo("Talebi çözüldü olarak kapatma", f"/api/destek/{tid}/coz", {}, "ok")
senaryo("Talebi silme", f"/api/destek/{tid}", {}, "ok", "DELETE")
# ---------------------------------------------------------------- iptal
senaryo("İptal nedeni zorunludur", f"/api/abonelikler/{aid}/iptal", {}, "hata")
senaryo("Aboneliği iptal etme", f"/api/abonelikler/{aid}/iptal", dict(neden_id=1, geri_bildirim="test"), "ok")
senaryo("İptal edilmiş abonelik tekrar iptal edilemez", f"/api/abonelikler/{aid}/iptal", dict(neden_id=1), "hata")
# ---------------------------------------------------------------- paketler
senaryo("Negatif paket ücreti reddedilir", "/api/paketler/3/fiyat", dict(aylik_ucret=-1, yillik_ucret=10), "hata")
senaryo("Yıllık ücret 12 aylıktan fazla olamaz", "/api/paketler/3/fiyat", dict(aylik_ucret=399, yillik_ucret=9999), "hata")
senaryo("Paket fiyatını güncelleme", "/api/paketler/3/fiyat", dict(aylik_ucret=399, yillik_ucret=3990), "ok")
senaryo("Pakete özellik ekleme", "/api/paketler/1/ozellik", dict(ozellik_id=3), "ok")
senaryo("Aynı özellik pakete iki kez eklenemez", "/api/paketler/1/ozellik", dict(ozellik_id=3), "hata")
senaryo("Paketten özellik kaldırma", "/api/paketler/1/ozellik/3", {}, "ok", "DELETE")
senaryo("Kullanımdaki model paketlerden kaldırılamaz", "/api/modeller/3/paketler", {}, "hata", "DELETE")
senaryo("Eski kullanım kayıtlarını silme", f"/api/kullanicilar/{uid}/kullanim-arsivle", dict(tarih="2026-01-01"), "ok")

# ---------------------------------------------------------------- arama, filtre, sorgu paneli (GET / API)
def get_test(amac, url, kosul):
    r = c.get(url)
    basarili = r.status_code == 200 and kosul(r)
    sonuclar.append(dict(no=len(sonuclar) + 1, amac=amac, islem=f"GET {url}", beklenen="ok",
                         gerceklesen="ok" if basarili else "hata", mesaj=f"HTTP {r.status_code}",
                         durum="Başarılı" if basarili else "Başarısız"))
    print(f"{'OK ' if basarili else '!! '}{len(sonuclar):>2}. {amac:58s} -> HTTP {r.status_code}")


def api_test(amac, no, govde, beklenen_kod, kosul=lambda j: True):
    r = c.post(f"/api/sorgu/{no}", json=govde)
    j = r.get_json() or {}
    basarili = r.status_code == beklenen_kod and kosul(j)
    ozet = j.get("hata") or f"{j.get('kayit_sayisi')} kayıt"
    sonuclar.append(dict(no=len(sonuclar) + 1, amac=amac, islem=f"POST /api/sorgu/{no}",
                         beklenen="ok" if beklenen_kod == 200 else "hata",
                         gerceklesen="ok" if r.status_code == 200 else "hata", mesaj=ozet,
                         durum="Başarılı" if basarili else "Başarısız"))
    print(f"{'OK ' if basarili else '!! '}{len(sonuclar):>2}. {amac:58s} -> {r.status_code}: {ozet}")


for yol in ["/", "/api/secenekler", "/api/kullanicilar", f"/api/kullanicilar/{uid}", "/api/abonelikler",
            "/api/odemeler", "/api/paketler", "/api/destek", "/api/veri", "/api/sorgular"]:
    get_test(f"Ekran verisi geliyor: {yol}", yol, lambda r: True)
get_test("Kullanıcı arama ve filtreleme", "/api/kullanicilar?q=yilmaz&paket=3&ulke=1",
         lambda r: r.get_json()["toplam"] >= 0)
get_test("Boş sonuç: eşleşmeyen arama", "/api/kullanicilar?q=zzzzyyyy", lambda r: r.get_json()["toplam"] == 0)
get_test("Ödemeleri tutar ve tarih aralığıyla filtreleme",
         "/api/odemeler?durum=basarili&min=500&max=1000&bas=2026-01-01&bit=2026-06-30",
         lambda r: all(500 <= x["tutar"] <= 1000 for x in r.get_json()["satirlar"]))
get_test("Abonelikleri durum ve paket ile filtreleme", "/api/abonelikler?durum=iptal&paket=3",
         lambda r: all(x["durum"] == "iptal" and x["paket"] == "Plus" for x in r.get_json()["satirlar"]))
get_test("Destek taleplerini kategori ile filtreleme", "/api/destek?kategori=kota",
         lambda r: all(x["kategori"] == "kota" for x in r.get_json()["satirlar"]))
get_test("Aktif abonelikleri CSV olarak dışa aktarma", "/api/disa-aktar?format=csv", lambda r: b"abonelik_id" in r.data)
get_test("Dashboard verisi (filtreli)", "/api/dashboard?bas=2026-01-01&bit=2026-12-10&paket=3&ulke=1",
         lambda r: "kpi" in r.get_json())
r = c.get("/api/dashboard?bas=2026-12-01&bit=2026-01-01")
sonuclar.append(dict(no=len(sonuclar) + 1, amac="Dashboard'da ters tarih aralığı reddedilir",
                     islem="GET /api/dashboard", beklenen="hata", gerceklesen="hata" if r.status_code == 400 else "ok",
                     mesaj=(r.get_json() or {}).get("hata"), durum="Başarılı" if r.status_code == 400 else "Başarısız"))
print(f"{'OK ' if r.status_code == 400 else '!! '}{len(sonuclar):>2}. Dashboard'da ters tarih aralığı reddedilir")
api_test("Sorgu paneli: parametreli sorgu çalışır", 3, dict(baslangic="2026-11-01", bitis="2026-11-30"), 200,
         lambda j: j.get("kayit_sayisi") == 10)
api_test("Sorgu paneli: hatalı tarih girdisi reddedilir", 3, dict(baslangic="bozuk", bitis="2026-11-30"), 400)
once = tekil("SELECT COUNT(*) FROM kullanici")
api_test("SQL injection denemesi etkisiz kalır", 17, dict(anahtar="'; DROP TABLE kullanici; --"), 200,
         lambda j: j.get("kayit_sayisi") == 0)
sonra = tekil("SELECT COUNT(*) FROM kullanici")
print(f"     kullanıcı sayısı önce {once}, sonra {sonra} (değişmemeli)")

# ---------------------------------------------------------------- temizlik
temizle(uid)
basarisiz = [s for s in sonuclar if s["durum"] != "Başarılı"]
print(f"\n{len(sonuclar)} senaryo, {len(sonuclar) - len(basarisiz)} başarılı, {len(basarisiz)} başarısız.")

satirlar = ["# Test Senaryoları ve Sonuçları", "", f"Çalıştırma tarihi: {BUGUN:%d.%m.%Y}", "",
            "| No | Amaç | İşlem | Beklenen | Gerçekleşen | Uygulamanın mesajı | Durum |",
            "|---:|---|---|---|---|---|---|"]
for s in sonuclar:
    satirlar.append(f"| {s['no']} | {s['amac']} | `{s['islem']}` | {s['beklenen']} | {s['gerceklesen']} | "
                    f"{(s['mesaj'] or '').replace('|', '/')} | {s['durum']} |")
(ROOT / "Data" / "test_sonuclari.md").write_text("\n".join(satirlar) + "\n", encoding="utf-8")
print("Sonuçlar: Data/test_sonuclari.md")
sys.exit(1 if basarisiz else 0)
