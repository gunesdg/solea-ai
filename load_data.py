#!/usr/bin/env python3
"""
Solea AI – Veri temizleme ve veritabanına aktarım
================================================
Data/raw/ klasöründeki CSV dosyalarını okur, her tablo için doğrulama ve
temizleme kurallarını uygular, geçerli kayıtları SQL Server'a aktarır.

  * Metin alanlarındaki baştaki/sondaki boşluklar silinir, boş metin NULL olur.
  * E-postalar küçük harfe çevrilir, formatı kontrol edilir, tekrar edenler atılır.
  * Zorunlu alanı boş olan, negatif değer içeren, geçersiz/gelecek tarihli kayıtlar reddedilir.
  * Var olmayan bir kayda bağlanan (yetim) satırlar reddedilir -> ilişkiler korunur.
  * Aynı günün kullanım kaydı ya da aynı dönemin başarılı ödemesi iki kez yüklenmez.

Her tablo için kaç kaydın okunduğu / eklendiği / reddedildiği veri_aktarimi
tablosuna yazılır; ayrıntılar Data/temizleme_raporu.md dosyasına kaydedilir.

Çalıştırma:
    python Scripts/load_data.py             # veritabanını ve tabloları kurar, veriyi yükler
    python Scripts/load_data.py --no-reset  # tablolara dokunmadan sadece yükler
Bağlantı: SQL Server, Windows kimlik doğrulaması. Veritabanı yoksa oluşturulur.
Sunucu adı otomatik bulunur; gerekirse SOLEA_SQL_SERVER ortam değişkeniyle verilir.
"""
import csv
import os
import re
import sys
from collections import Counter, defaultdict
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "SourceCode"))
import db  # noqa: E402  (bağlantı ayarları ve sunucu/sürücü bulma uygulamayla ortak)

RAW = ROOT / "Data" / "raw"
SCHEMA = ROOT / "database" / "01_schema.sql"
VIEWS = ROOT / "database" / "02_views.sql"
BUGUN = date(2026, 12, 10)
EMAIL_RE = re.compile(r"^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$")

# Yükleme sırası: önce bağımsız tablolar, sonra onlara bağlananlar (FK sırası)
SIRA = ["ulke", "sehir", "organizasyon", "kullanici", "paket", "ozellik", "paket_ozellik", "ai_model",
        "paket_model", "abonelik", "paket_degisikligi", "iptal_nedeni", "iptal_kaydi", "odeme_yontemi",
        "odeme", "kullanim_kaydi", "destek_talebi"]

# Hangi sütun hangi tablonun kimliğine bağlı (yetim kayıt kontrolü için)
FK = {
    "sehir": {"ulke_id": "ulke"},
    "organizasyon": {"sehir_id": "sehir"},
    "kullanici": {"sehir_id": "sehir", "organizasyon_id": "organizasyon"},
    "paket_ozellik": {"paket_id": "paket", "ozellik_id": "ozellik"},
    "paket_model": {"paket_id": "paket", "model_id": "ai_model"},
    "abonelik": {"kullanici_id": "kullanici", "paket_id": "paket"},
    "paket_degisikligi": {"abonelik_id": "abonelik", "eski_paket_id": "paket", "yeni_paket_id": "paket"},
    "iptal_kaydi": {"abonelik_id": "abonelik", "neden_id": "iptal_nedeni"},
    "odeme": {"abonelik_id": "abonelik", "yontem_id": "odeme_yontemi"},
    "kullanim_kaydi": {"kullanici_id": "kullanici", "model_id": "ai_model"},
    "destek_talebi": {"kullanici_id": "kullanici"},
}
PK = {"ulke": "ulke_id", "sehir": "sehir_id", "organizasyon": "organizasyon_id", "kullanici": "kullanici_id",
      "paket": "paket_id", "ozellik": "ozellik_id", "ai_model": "model_id", "abonelik": "abonelik_id",
      "iptal_nedeni": "neden_id", "odeme_yontemi": "yontem_id"}
TARIH_ALANLARI = ["kayit_tarihi", "baslangic_tarihi", "degisiklik_tarihi", "iptal_tarihi", "odeme_tarihi",
                  "tarih", "yayin_tarihi"]


def tarih(s):
    return datetime.strptime(s[:10], "%Y-%m-%d").date()


def temizle_tablo(tablo, satirlar, gecerli_id):
    """(kabul_edilenler, ret_nedenleri Counter, düzeltme sayısı) döndürür."""
    kabul, ret, duzeltme = [], Counter(), 0
    gorulen = set()
    for r in satirlar:
        # 1) Boşlukları temizle, boş metni NULL yap
        for k, v in r.items():
            if isinstance(v, str):
                t = v.strip()
                if t != v:
                    duzeltme += 1
                r[k] = t if t != "" else None

        # 2) Yetim kayıt kontrolü
        yetim = False
        for kol, hedef in FK.get(tablo, {}).items():
            if r[kol] is not None and int(r[kol]) not in gecerli_id[hedef]:
                yetim = True
        if yetim:
            ret["İlişkili kayıt bulunamadı (yetim kayıt)"] += 1
            continue

        # 3) Gelecek tarih kontrolü
        if any(r.get(a) and tarih(r[a]) > BUGUN for a in TARIH_ALANLARI):
            ret["Gelecek tarihli kayıt"] += 1
            continue

        # 4) Tabloya özel kurallar
        if tablo == "kullanici":
            if not r["ad"] or not r["soyad"] or not r["eposta"]:
                ret["Zorunlu alan boş (ad/soyad/e-posta)"] += 1
                continue
            e = r["eposta"].lower()
            if e != r["eposta"]:
                duzeltme += 1
            r["eposta"] = e
            if not EMAIL_RE.match(e):
                ret["Geçersiz e-posta formatı"] += 1
                continue
            if e in gorulen:
                ret["Tekrarlanan e-posta (mükerrer kullanıcı)"] += 1
                continue
            gorulen.add(e)

        elif tablo == "kullanim_kaydi":
            if int(r["girdi_token"]) < 0 or int(r["cikti_token"]) < 0 or int(r["istek_sayisi"]) < 0:
                ret["Negatif token/istek değeri"] += 1
                continue
            anahtar = (r["kullanici_id"], r["model_id"], r["tarih"])
            if anahtar in gorulen:
                ret["Aynı gün için tekrarlanan kullanım kaydı"] += 1
                continue
            gorulen.add(anahtar)

        elif tablo == "odeme":
            if float(r["tutar"]) < 0:
                ret["Negatif ödeme tutarı"] += 1
                continue
            if tarih(r["donem_bitis"]) <= tarih(r["donem_baslangic"]):
                ret["Dönem bitişi başlangıçtan önce"] += 1
                continue
            if r["durum"] == "basarili":
                anahtar = (r["abonelik_id"], r["donem_baslangic"])
                if anahtar in gorulen:
                    ret["Aynı dönem için mükerrer başarılı tahsilat"] += 1
                    continue
                gorulen.add(anahtar)

        elif tablo == "abonelik":
            if r["bitis_tarihi"] and tarih(r["bitis_tarihi"]) < tarih(r["baslangic_tarihi"]):
                ret["Bitiş tarihi başlangıçtan önce"] += 1
                continue

        if PK.get(tablo):
            pk = int(r[PK[tablo]])
            if pk in gecerli_id[tablo]:
                ret["Tekrarlanan birincil anahtar"] += 1
                continue
            gecerli_id[tablo].add(pk)
        kabul.append(r)
    return kabul, ret, duzeltme


def betik_calistir(cur, yol):
    """SSMS'teki gibi GO satırlarıyla ayrılmış SQL dosyasını parça parça çalıştırır."""
    metin = yol.read_text(encoding="utf-8")
    for parca in re.split(r"^\s*GO\s*$", metin, flags=re.M | re.I):
        if parca.strip():
            cur.execute(parca)


def donustur(deger, tip):
    """CSV'deki metni sütunun SQL Server veri tipine çevirir."""
    if deger is None:
        return None
    if tip in ("int", "bigint", "smallint", "tinyint"):
        return int(deger)
    if tip == "decimal":
        return Decimal(deger)
    if tip == "bit":
        return deger in ("True", "true", "1")
    if tip == "date":
        return date.fromisoformat(deger[:10])
    if tip.startswith("datetime"):
        return datetime.fromisoformat(deger)
    return deger


def main():
    reset = "--no-reset" not in sys.argv
    gecerli_id = defaultdict(set)
    rapor = ["# Veri Temizleme Raporu", "",
             f"Aktarım zamanı: {datetime.now():%Y-%m-%d %H:%M}", "",
             "| Tablo | Okunan | Eklenen | Reddedilen | Düzeltilen alan |", "|---|---:|---:|---:|---:|"]
    detay = ["", "## Reddedilen kayıtların nedenleri", ""]

    # 1) Veritabanı yoksa oluştur
    with db.baglan(veritabani="master", autocommit=True) as conn:
        print(f"SQL Server'a bağlanıldı: {db.secilen_sunucu()} (sürücü: {db.surucu()})")
        conn.cursor().execute(f"IF DB_ID(N'{db.VERITABANI}') IS NULL CREATE DATABASE [{db.VERITABANI}]")

    conn = db.baglan()
    cur = conn.cursor()
    if reset:
        betik_calistir(cur, SCHEMA)
        conn.commit()
        print("Tablolar oluşturuldu.")
    for tablo in SIRA:
        dosya = RAW / f"{tablo}.csv"
        with open(dosya, encoding="utf-8") as fh:
            satirlar = list(csv.DictReader(fh))
        kabul, ret, duz = temizle_tablo(tablo, satirlar, gecerli_id)
        kolonlar = list(satirlar[0].keys())
        cur.execute("SELECT COLUMN_NAME, DATA_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = ?", tablo)
        tipler = {k: t for k, t in cur.fetchall()}
        degerler = [[donustur(r[k], tipler[k]) for k in kolonlar] for r in kabul]
        kimlikli = cur.execute("SELECT OBJECTPROPERTY(OBJECT_ID(?), 'TableHasIdentity')", tablo).fetchone()[0] == 1
        if kimlikli:  # CSV'deki numaralar korunsun (ilişkiler bu numaralara bağlı)
            cur.execute(f"SET IDENTITY_INSERT {tablo} ON")
        cur.fast_executemany = True
        komut = f"INSERT INTO {tablo} ({', '.join(kolonlar)}) VALUES ({', '.join('?' * len(kolonlar))})"
        for i in range(0, len(degerler), 5000):
            cur.executemany(komut, degerler[i:i + 5000])
        cur.fast_executemany = False
        if kimlikli:
            cur.execute(f"SET IDENTITY_INSERT {tablo} OFF")
        cur.execute(
            "INSERT INTO veri_aktarimi (hedef_tablo, kaynak_dosya, okunan_kayit, eklenen_kayit, "
            "reddedilen_kayit, notlar) VALUES (?, ?, ?, ?, ?, ?)",
            tablo, f"Data/raw/{tablo}.csv", len(satirlar), len(kabul), sum(ret.values()),
            "; ".join(f"{k}: {v}" for k, v in ret.items()) or None)
        conn.commit()
        rapor.append(f"| {tablo} | {len(satirlar):,} | {len(kabul):,} | {sum(ret.values()):,} | {duz:,} |")
        for k, v in ret.items():
            detay.append(f"- **{tablo}** – {k}: {v}")
        print(f"{tablo:20s} okunan {len(satirlar):>8,}  eklenen {len(kabul):>8,}  reddedilen {sum(ret.values()):>4}")
    betik_calistir(cur, VIEWS)
    conn.commit()
    conn.close()
    print("View'lar oluşturuldu.")
    (ROOT / "Data" / "temizleme_raporu.md").write_text("\n".join(rapor + detay) + "\n", encoding="utf-8")
    print("Rapor: Data/temizleme_raporu.md")


if __name__ == "__main__":
    try:
        main()
    except db.BaglantiHatasi as e:
        print(e)
        sys.exit(1)
