# Solea AI – Yapay Zekâ Uygulaması Abonelik Yönetim Sistemi

Veritabanı Yönetim Sistemleri dersi dönem projesi.
Hayali bir yapay zekâ uygulaması olan **Solea AI**'ın abonelerini, paketlerini, ödemelerini,
model kullanımını ve destek taleplerini yöneten SQL Server veritabanı ve web tabanlı yönetim paneli.

| | |
|---|---|
| **Hazırlayan** | Ecegüneş Dağ (241046017), bireysel proje |
| **Üniversite / bölüm** | İstanbul Gedik Üniversitesi, Yazılım Mühendisliği |
| **Ders** | Veritabanı Yönetim Sistemleri |
| **Öğretim elemanı** | Dr. Öğr. Üyesi Burcu Bektaş Güneş |
| **Proje raporu** | [Project_Report.pdf](Project_Report.pdf) |
| **ER diyagramı** | [ER_Diagram.pdf](ER_Diagram.pdf) |
| **Veritabanı yedeği** | [Database.zip](Database.zip) (içinde SQL Server yedeği `Database.bak`) |
| **Canlı uygulama** | Yok; uygulama aşağıdaki adımlarla yerelde çalıştırılır |

**Öne çıkanlar:** 18 tablo (3NF), yaklaşık 284 bin kayıt, 30 belgelenmiş analiz sorgusu (17'si ileri düzey),
16 INSERT/UPDATE/DELETE komutu, 3 view, 22 iş kuralı, 56/56 başarılı test senaryosu.

> İsim: "Sol" (güneş) + "e" (Ece) + "a" (AI).

## Teknolojiler

| Katman | Teknoloji |
|---|---|
| Veritabanı | Microsoft SQL Server 2017 ve üzeri (T-SQL) |
| Backend | Python 3, Flask (JSON API), pyodbc |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, Motion, Lucide ikonları |
| Görselleştirme | SVG ve CSS ile yazılmış grafikler (güneş/yörünge görseli, çubuk grafikler, ısı haritası) |
| Veri üretimi ve aktarımı | Python, Faker, CSV |

## Ekran görüntüleri

| Genel bakış (dashboard) | SQL sorgu paneli |
|---|---|
| ![Genel bakış](docs/ekran_goruntuleri/01_genel_bakis.png) | ![SQL sorgu paneli](docs/ekran_goruntuleri/09_sql_sorgu_paneli.png) |
| **Kullanıcı detayı** | **Paketler** |
| ![Kullanıcı detayı](docs/ekran_goruntuleri/04_kullanici_detay.png) | ![Paketler](docs/ekran_goruntuleri/07_paketler.png) |

Dashboard grafikleri:

![Gelir grafikleri](docs/ekran_goruntuleri/02a_gelir_grafikleri.png)
![Analiz grafikleri](docs/ekran_goruntuleri/02b_analiz_grafikleri.png)

Diğer ekranların görüntüleri `docs/ekran_goruntuleri/` klasöründe ve proje raporunun 8. bölümündedir.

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
Project_Report.pdf  Proje raporu
Database.zip     SQL Server veritabanı yedeği (Database.bak, GitHub dosya boyutu sınırı nedeniyle sıkıştırılmış)
docs/            Ekran görüntüleri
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

Depodaki `Database.zip` içindeki `Database.bak` dosyası, veriler yüklenmiş `SoleaAI` veritabanının
yedeğidir. Kurulum adımlarını çalıştırmak yerine bu yedek de kullanılabilir: ZIP'i açın, SSMS'te
**Databases → Restore Database… → Device** ile `Database.bak` dosyasını seçin. Yeni yedek almak için veritabanına sağ tıklayıp **Tasks → Back Up…** kullanın.

## Veri kaynağı

Gerçek abonelik verisi şirketlere özel olduğundan veriler, şartnamenin 5. maddesinin izin verdiği
şekilde `Scripts/generate_data.py` ile **kurallı ve gerçekçi biçimde üretilmiştir**. Kişisel veri içermez:
Türkçe isimler yaygın ad ve soyad listelerinden, diğer ülkelerin isimleri [Faker](https://faker.readthedocs.io/)
kütüphanesiyle seçilir; e-postalar `example.com` gibi rezerve alan adlarını kullanır, kurum adları hayalidir.
Ülke kodları [ISO 3166](https://www.iso.org/iso-3166-country-codes.html) standardındandır.
Temizleme adımını göstermek için ham veriye bilerek hatalı kayıtlar eklenir ve `load_data.py`
bunları ayıklar (bkz. `Data/temizleme_raporu.md`).
