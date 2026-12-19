#!/usr/bin/env python3
"""
Kurulumdan sonra tek komutla her şeyi dener:
  1. SQL Server bağlantısı ve ODBC sürücüsü
  2. 30 analiz sorgusu, 16 veri değiştiren komut, tutarlılık kontrolleri  (test_sorgular.py)
  3. Ekranlar üzerinden 50'den fazla kullanım ve iş kuralı senaryosu      (test_uygulama.py)

Sonda hata varsa "HATA AYRINTILARI" bölümünü kopyalayıp gönderin.
Çalıştırma: python Scripts/kurulum_kontrol.py
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sonuc = {}
for ad, betik in [("Sorgular ve veri", "test_sorgular.py"), ("Uygulama senaryoları", "test_uygulama.py")]:
    print(f"\n{'=' * 70}\n{ad}\n{'=' * 70}", flush=True)
    sonuc[ad] = subprocess.run([sys.executable, str(ROOT / "Scripts" / betik)]).returncode == 0

print(f"\n{'=' * 70}\nÖZET")
for ad, ok in sonuc.items():
    print(f"  {'✔ Sorun yok' if ok else '✘ Hata var  '}  {ad}")
print("Her şey yolundaysa uygulamayı başlatın:  cd SourceCode  ->  python app.py" if all(sonuc.values())
      else "Yukarıdaki hata ayrıntılarını kopyalayıp gönderin.")
