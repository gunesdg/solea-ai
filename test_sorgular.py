#!/usr/bin/env python3
"""
Sorgu kataloğundaki tüm SELECT sorgularını varsayılan parametrelerle SQL Server'da
çalıştırır, kayıt sayısını ve süreyi raporlar; CRUD komutlarını geri alınan (ROLLBACK)
bir işlem içinde dener; veri tutarlılık kontrollerini çalıştırır ve şartnamedeki minimum
teknik sayılarının karşılanıp karşılanmadığını kontrol eder.

Çalıştırma: python Scripts/test_sorgular.py [-v]   (-v: her sorgunun ilk 3 satırını da yazar)
"""
import re
import sys
import time
from collections import Counter
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "SourceCode"))
import db  # noqa: E402
from sorgular import CRUD_SORGULARI, SELECT_SORGULARI, komutlara_ayir  # noqa: E402

SART = {"WHERE": 5, "ORDER BY": 3, "DISTINCT": 3, "LIKE/BETWEEN/IN": 5, "INNER JOIN": 5, "LEFT JOIN": 3,
        "3+ TABLO JOIN": 3, "GROUP BY": 5, "HAVING": 3, "COUNT": 1, "SUM": 1, "AVG": 1, "MIN": 1, "MAX": 1,
        "SUBQUERY": 5, "CORRELATED SUBQUERY": 2, "CASE WHEN": 3, "VIEW": 3, "İLERİ DÜZEY PROBLEM": 10,
        "INSERT": 5, "UPDATE": 5, "DELETE": 5}


def deger(p):
    v = p["varsayilan"]
    return date.fromisoformat(v) if p["tur"] == "date" else v


def main():
    verbose = "-v" in sys.argv
    sayac, hatalar = Counter(), []
    conn = db.baglan()
    cur = conn.cursor()
    print(f"Sunucu: {db.secilen_sunucu()} | Sürücü: {db.surucu()} | Veritabanı: {db.VERITABANI}\n")

    print("Analiz sorguları:")
    for s in SELECT_SORGULARI:
        metin, degerler = db.hazirla(s["sql"], {p["ad"]: deger(p) for p in s["parametreler"]})
        t = time.perf_counter()
        try:
            cur.execute(metin, degerler)
            satirlar = cur.fetchall()
            ms = (time.perf_counter() - t) * 1000
            print(f"  [{'OK ' if satirlar else 'BOŞ'}] {s['no']:>2}. {s['ad'][:60]:60s} {len(satirlar):>5} satır {ms:7.0f} ms")
            if verbose:
                print("        ", [d[0] for d in cur.description])
                for r in satirlar[:3]:
                    print("        ", tuple(r))
        except Exception as e:  # noqa: BLE001
            hatalar.append(f"Sorgu {s['no']} ({s['ad']}): {e}")
            print(f"  [HATA] {s['no']:>2}. {s['ad']}")
        for tk in s["teknikler"]:
            sayac["LIKE/BETWEEN/IN" if tk in ("LIKE", "BETWEEN", "IN") else tk] += 1
        sayac["İLERİ DÜZEY PROBLEM"] += s["ileri"]
    cur.execute("SELECT COUNT(*) FROM sys.views WHERE name LIKE 'v[_]%'")
    sayac["VIEW"] = cur.fetchone()[0]

    print("\nVeri değiştiren komutlar (işlem sonunda geri alınır):")
    conn.rollback()
    for c in CRUD_SORGULARI:
        params = {}
        for k, v in c["ornek"].items():
            if isinstance(v, str) and v.startswith("(SELECT"):
                v = cur.execute(v[1:-1]).fetchone()[0]
            elif isinstance(v, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
                v = date.fromisoformat(v)
            params[k] = v
        try:
            etkilenen = []
            for komut in komutlara_ayir(c["sql"]):
                metin, degerler = db.hazirla(komut, params)
                cur.execute(metin, degerler)
                etkilenen.append(str(len(cur.fetchall()) if cur.description else cur.rowcount))
            print(f"  [OK]   {c['kod']} {c['tur']:6s} {c['ad']}  ({' + '.join(etkilenen)} satır)")
        except Exception as e:  # noqa: BLE001
            hatalar.append(f"{c['kod']} ({c['ad']}): {e}")
            print(f"  [HATA] {c['kod']} {c['ad']}")
        sayac[c["tur"]] += 1
    conn.rollback()

    print("\nVeri tutarlılık kontrolleri (hepsi 0 olmalı):")
    try:
        cur.execute((ROOT / "database" / "03_tutarlilik_kontrolleri.sql").read_text(encoding="utf-8"))
        for ad, adet in cur.fetchall():
            print(f"  [{'OK ' if adet == 0 else '!! '}] {ad}: {adet}")
            if adet:
                hatalar.append(f"Tutarlılık: {ad} = {adet}")
    except Exception as e:  # noqa: BLE001
        hatalar.append(f"Tutarlılık kontrolleri: {e}")
    conn.close()

    print("\nŞartname kontrolü:")
    for k, gerekli in SART.items():
        print(f"  {'✔' if sayac[k] >= gerekli else '✘'} {k:22s} gerekli {gerekli:>2}  mevcut {sayac[k]:>2}")

    print(f"\nToplam {len(SELECT_SORGULARI)} SELECT, {len(CRUD_SORGULARI)} CRUD sorgusu, {len(hatalar)} hata.")
    if hatalar:
        print("\n===== HATA AYRINTILARI (bu bölümü kopyalayıp gönderebilirsiniz) =====")
        for h in hatalar:
            print("-", h)
    sys.exit(1 if hatalar else 0)


if __name__ == "__main__":
    try:
        main()
    except db.BaglantiHatasi as e:
        print(e)
        sys.exit(1)
