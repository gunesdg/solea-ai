#!/usr/bin/env python3
"""
TumKodlar.sql dosyasını otomatik üretir (SQL Server / T-SQL). İçerik:
  1. Veritabanı ve tablo oluşturma (PK, FK, kısıtlar)      <- database/01_schema.sql
  2. Referans verilerin INSERT komutları                     <- Data/raw/*.csv
  3. View tanımları                                          <- database/02_views.sql
  4. SELECT / analiz sorguları (numara, ad, amaç, teknik)   <- SourceCode/sorgular.py
  5. INSERT / UPDATE / DELETE örnekleri (BEGIN TRAN ... ROLLBACK) <- SourceCode/sorgular.py
  6. Veri tutarlılık kontrolleri                             <- database/03_tutarlilik_kontrolleri.sql

Her sorgunun önüne parametreleri için DECLARE @ad = varsayılan değer yazılır ve sorgular
GO ile ayrılır; böylece dosya SSMS'te tamamı ya da sorgu sorgu çalıştırılabilir.
Bu script veritabanına bağlanmaz.
Çalıştırma: python Scripts/build_tumkodlar.py
"""
import csv
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "SourceCode"))
from sorgular import CRUD_SORGULARI, SELECT_SORGULARI  # noqa: E402

VERITABANI = "SoleaAI"
REFERANS = ["ulke", "sehir", "paket", "ozellik", "paket_ozellik", "ai_model", "paket_model", "iptal_nedeni",
            "odeme_yontemi"]
KIMLIKSIZ = {"paket_ozellik", "paket_model"}
TARIH = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def literal(v):
    if v is None or v == "":
        return "NULL"
    if isinstance(v, bool) or v in ("True", "False"):
        return "1" if v in (True, "True") else "0"
    if isinstance(v, (int, float)):
        return str(v)
    if isinstance(v, str) and v.startswith("(SELECT"):
        return v
    if isinstance(v, str) and re.fullmatch(r"-?\d+(\.\d+)?", v):
        return v
    if isinstance(v, str) and TARIH.match(v):
        return f"'{v}'"
    return "N'" + str(v).replace("'", "''") + "'"


def sql_tipi(deger, tur=None):
    if tur == "date" or (isinstance(deger, str) and TARIH.match(deger)):
        return "DATE"
    if tur == "number":
        return "DECIMAL(18,4)"
    if isinstance(deger, bool):
        return "BIT"
    if isinstance(deger, int) or deger is None or (isinstance(deger, str) and deger.startswith("(SELECT")):
        return "INT"
    if isinstance(deger, float):
        return "DECIMAL(10,2)"
    return "NVARCHAR(200)"


def declare(degerler, turler=None):
    turler = turler or {}
    return "".join(f"DECLARE @{ad} {sql_tipi(v, turler.get(ad))} = {literal(v)};\n" for ad, v in degerler.items())


def baslik(metin):
    return f"\n-- {'=' * 70}\n--  {metin}\n-- {'=' * 70}\n"


def main():
    out = [f"""-- {'=' * 70}
--  SOLEA AI – Yapay Zekâ Uygulaması Abonelik Yönetim Sistemi
--  TumKodlar.sql  (otomatik üretildi: Scripts/build_tumkodlar.py)
--  Veritabanı: Microsoft SQL Server 2017 ve üzeri
--
--  Bölümler
--   1. Veritabanı, tablolar ve kısıtlar   4. Analiz sorguları ({len(SELECT_SORGULARI)} adet)
--   2. Referans veriler (INSERT)          5. INSERT / UPDATE / DELETE ({len(CRUD_SORGULARI)} adet)
--   3. View'lar (3 adet)                  6. Veri tutarlılık kontrolleri
--
--  Toplu veriler (kullanıcı, abonelik, ödeme, kullanım ...) Scripts/load_data.py ile
--  CSV dosyalarından aktarılır; tam veri için Database.bak dosyasını geri yükleyin.
--  SSMS'te tamamını (F5) ya da bir sorguyu seçip tek başına çalıştırabilirsiniz.
-- {'=' * 70}
"""]
    out.append(baslik("1. VERİTABANI, TABLOLAR, PK / FK VE KISITLAR"))
    out.append(f"IF DB_ID(N'{VERITABANI}') IS NULL CREATE DATABASE [{VERITABANI}];\nGO\nUSE [{VERITABANI}];\nGO\n")
    out.append((ROOT / "database" / "01_schema.sql").read_text(encoding="utf-8") + "GO\n")

    out.append(baslik("2. REFERANS VERİLER (INSERT)"))
    for t in REFERANS:
        with open(ROOT / "Data" / "raw" / f"{t}.csv", encoding="utf-8") as fh:
            satirlar = list(csv.DictReader(fh))
        kol = list(satirlar[0].keys())
        out.append(f"\n-- {t} ({len(satirlar)} kayıt)\n")
        if t not in KIMLIKSIZ:
            out.append(f"SET IDENTITY_INSERT {t} ON;\n")
        out.append(f"INSERT INTO {t} ({', '.join(kol)}) VALUES\n")
        out.append(",\n".join("    (" + ", ".join(literal(r[k]) for k in kol) + ")" for r in satirlar) + ";\n")
        if t not in KIMLIKSIZ:
            out.append(f"SET IDENTITY_INSERT {t} OFF;\n")
    out.append("GO\n")

    out.append(baslik("3. VIEW'LAR"))
    out.append((ROOT / "database" / "02_views.sql").read_text(encoding="utf-8"))

    out.append(baslik("4. ANALİZ VE RAPORLAMA SORGULARI (SELECT)"))
    for s in SELECT_SORGULARI:
        degerler = {p["ad"]: p["varsayilan"] for p in s["parametreler"]}
        turler = {p["ad"]: p["tur"] for p in s["parametreler"]}
        out.append(f"""
-- ----------------------------------------------------------------------
-- Sorgu {s['no']}: {s['ad']}{'   [İLERİ DÜZEY ANALİZ]' if s['ileri'] else ''}
-- Amaç      : {s['amac']}
-- Teknikler : {', '.join(s['teknikler'])}
-- ----------------------------------------------------------------------
""")
        if degerler:
            out.append("-- Parametreler (değiştirip tekrar çalıştırabilirsiniz)\n" + declare(degerler, turler))
        out.append(s["sql"].strip() + "\nGO\n")

    out.append(baslik("5. VERİ EKLEME, GÜNCELLEME VE SİLME (INSERT / UPDATE / DELETE)"))
    out.append("-- Uygulamanın yönetim ekranlarında çalışan komutlar. Örnek değerlerle denenir ve\n"
               "-- verinin kalıcı olarak değişmemesi için bölüm sonunda ROLLBACK ile geri alınır.\n\n"
               "BEGIN TRANSACTION;\nGO\n")
    for c in CRUD_SORGULARI:
        out.append(f"\n-- {c['kod']} | {c['tur']} | {c['ad']}  (Ekran: {c['ekran']})\n")
        out.append(declare(c["ornek"]))
        out.append(c["sql"].strip() + "\nGO\n")
    out.append("\nROLLBACK TRANSACTION;\nGO\n")

    out.append(baslik("6. VERİ TUTARLILIK KONTROLLERİ (tümü 0 dönmeli)"))
    out.append((ROOT / "database" / "03_tutarlilik_kontrolleri.sql").read_text(encoding="utf-8") + "GO\n")

    hedef = ROOT / "TumKodlar.sql"
    hedef.write_text("".join(out), encoding="utf-8-sig")  # BOM: SSMS Türkçe karakterleri doğru okusun
    print(f"{hedef.name} oluşturuldu ({hedef.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
