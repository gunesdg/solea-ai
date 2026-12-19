# Solea AI – Yapay Zekâ Uygulaması Abonelik Yönetim Sistemi

Veritabanı Yönetim Sistemleri dersi dönem projesi.
Hayali bir yapay zekâ uygulaması olan **Solea AI**'ın abonelerini, paketlerini, ödemelerini,
model kullanımını ve destek taleplerini yöneten SQL Server veritabanı ve web tabanlı yönetim paneli.

**Hazırlayan:** Ece Güneş Dağ

> İsim: "Sol" (güneş) + "e" (Ece) + "a" (AI).

## Teknolojiler

| Katman | Teknoloji |
|---|---|
| Veritabanı | Microsoft SQL Server 2017 ve üzeri (T-SQL) |
| Backend | Python 3, Flask (JSON API), pyodbc |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Motion, Lucide ikonları |
| Görselleştirme | SVG ve CSS ile yazılmış grafikler (güneş/yörünge görseli, çubuk grafikler, ısı haritası) |
| Veri üretimi ve aktarımı | Python, Faker, CSV |

## Klasör yapısı

```
database/        01_schema.sql (tablolar), 02_views.sql (view'lar), 03_tutarlilik_kontrolleri.sql
Scripts/         generate_data.py, load_data.py, build_tumkodlar.py, er_diagram.py,
                 test_sorgular.py, test_uygulama.py, kurulum_kontrol.py
SourceCode/      Flask uygulaması: app.py (API), db.py (bağlantı), panel.py (dashboard), sorgular.py
                 static/app/ derlenmiş arayüz (frontend/ klasöründen üretilir)
frontend/        Arayüzün kaynak kodu (React + TypeScript); tasarim_SoleaDashboard.tsx ilk tasarım dosyası
Data/raw/        Üretilen ham CSV dosyaları; Data/temizleme_raporu.md
TumKodlar.sql    Tüm SQL kodları (otomatik üretilir, SSMS'te doğrudan çalışır)
ER_Diagram.pdf   Veritabanı ilişki diyagramı
```

## Kurulum (Windows)

Gerekenler: SQL Server (Express, Developer veya okulda kullanılan sürüm), SSMS, Python 3.10+.

1. **Python paketlerini kurun** (proje klasöründe PowerShell açın):

   ```powershell
   pip install -r SourceCode\requirements.txt
   ```

2. **ODBC sürücüsünü kontrol edin.** Python'un SQL Server'a bağlanması için
   "ODBC Driver 17/18 for SQL Server" gerekir. Kontrol etmek için:

   ```powershell
   python -c "import pyodbc; print(pyodbc.drivers())"
   ```

   Listede `ODBC Driver 17 for SQL Server` ya da `ODBC Driver 18 for SQL Server` yoksa Microsoft'un
   sitesinden "ODBC Driver 18 for SQL Server" kurulum dosyasını indirip kurun.

3. **Veritabanını kurun ve veriyi yükleyin:**

   ```powershell
   python Scripts\load_data.py
   ```

   Bu komut `SoleaAI` veritabanını oluşturur (yoksa), tabloları ve view'ları kurar, CSV verilerini
   temizleyip yükler. Bağlantı Windows kimlik doğrulamasıyla yapılır; sunucu adı otomatik bulunur
   (`localhost`, `localhost\SQLEXPRESS`, `(localdb)\MSSQLLocalDB` sırayla denenir).
   Sunucunuzun adı farklıysa SSMS'in bağlantı penceresindeki "Server name" değerini verin:

   ```powershell
   $env:SOLEA_SQL_SERVER="BILGISAYARADI\SQLEXPRESS"
   ```

4. **Her şeyi tek komutla test edin:**

   ```powershell
   python Scripts\kurulum_kontrol.py
   ```

5. **Uygulamayı başlatın** ve tarayıcıda **http://127.0.0.1:5000** adresini açın:

   ```powershell
   cd SourceCode
   python app.py
   ```

Arayüz önceden derlenmiş olarak gelir; çalıştırmak için Node.js gerekmez. Uygulama internet bağlantısı
gerektirmez, yazı tipleri de derlenmiş dosyaların içindedir.

## Arayüzü değiştirmek (isteğe bağlı)

Arayüzün kaynak kodu `frontend/src` klasöründedir. Değişiklik yapmak için Node.js 20+ kurun:

```powershell
cd frontend
npm install
npm run dev      # geliştirme modu: http://localhost:5173 (python app.py ayrıca çalışıyor olmalı)
npm run build    # derleyip SourceCode\static\app klasörüne yazar
```

Arayüz yalnızca `/api/...` uç noktalarından veri alır; ekrandaki tüm sayı, grafik ve listeler
SQL Server'dan canlı gelir.

## Diğer komutlar

```powershell
python Scripts\generate_data.py     # CSV verilerini yeniden üretir (aynı tohumla aynı veri)
python Scripts\build_tumkodlar.py   # TumKodlar.sql dosyasını yeniden üretir
python Scripts\er_diagram.py        # ER diyagramını şemadan yeniden çizer (Graphviz gerekir)
```

## Veritabanı yedeği

SSMS'te `SoleaAI` veritabanına sağ tıklayın → **Tasks → Back Up…** → hedef olarak
`Database.bak` dosyasını seçin. Geri yüklemek için **Databases → Restore Database…**.

## Veri kaynağı

Gerçek abonelik verisi şirketlere özel olduğundan veriler, şartnamenin 5. maddesinin izin verdiği
şekilde `Scripts/generate_data.py` ile **kurallı ve gerçekçi biçimde üretilmiştir** (kişisel veri
içermez; isimler Faker kütüphanesiyle, e-postalar `example.com` alan adlarıyla oluşturulur).
Temizleme adımını göstermek için ham veriye bilerek hatalı kayıtlar eklenir ve `load_data.py`
bunları ayıklar (bkz. `Data/temizleme_raporu.md`).
