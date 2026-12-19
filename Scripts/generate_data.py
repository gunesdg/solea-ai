#!/usr/bin/env python3
"""
Solea AI – Sentetik (gerçekçi) veri üretici
==========================================
Bu script hayali "Solea AI" yapay zekâ uygulamasının 01.01.2025 – 10.12.2026
arasındaki abonelik geçmişini simüle eder ve sonuçları Data/raw/ klasörüne CSV
olarak yazar. Veriler rastgele değil, kurallara göre üretilir:

  * Kullanıcı kayıtları zamanla artar (uygulama büyüyor), eylül-ekim öğrenci etkisi var.
  * Kullanıcıların çoğu Ücretsiz paketle başlar; kotasını dolduranların ücretli
    pakete geçme olasılığı daha yüksektir.
  * Her ay belirli olasılıkla yükseltme, düşürme veya iptal olur.
  * 01.07.2026'da Plus/Pro/Ekip fiyatları arttı -> sonraki 3 ayda iptaller artar.
  * Başlangıç paketi 01.07.2025'te satıştan kalktı; kullanıcıları zamanla Plus'a geçer.
  * Ödemelerin bir kısmı başarısız olur; tekrar denemede de başarısızsa abonelik sona erer.
  * Günlük kullanım (istek / token) paketin erişebildiği modellere göre üretilir.
  * Ekip paketi şirketler (organizasyon) üzerinden satılır.

Veri temizleme adımını gösterebilmek için ham CSV'lere bilinçli olarak az sayıda
hatalı kayıt eklenir (tekrarlı, eksik, negatif, geçersiz tarih...). Bunları
load_data.py ayıklar.

Çalıştırma:  python3 Scripts/generate_data.py
"""
import csv
import math
import random
import unicodedata
from datetime import date, datetime, timedelta
from pathlib import Path

from faker import Faker

SEED = 42
random.seed(SEED)
Faker.seed(SEED)

START = date(2025, 1, 1)
END = date(2026, 12, 10)            # "bugün"
NOW = datetime(2026, 12, 10, 18, 0)
PRICE_HIKE = date(2026, 7, 1)
BASLANGIC_STOP = date(2025, 7, 1)

OUT = Path(__file__).resolve().parent.parent / "Data" / "raw"
OUT.mkdir(parents=True, exist_ok=True)

N_INDIVIDUAL = 3200
N_ORG = 45

# ---------------------------------------------------------------- yardımcılar
def add_months(d: date, n: int) -> date:
    m = d.month - 1 + n
    y = d.year + m // 12
    m = m % 12 + 1
    dim = [31, 29 if y % 4 == 0 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
    return date(y, m, min(d.day, dim))


def rand_date(a: date, b: date) -> date:
    if b <= a:
        return a
    return a + timedelta(days=random.randint(0, (b - a).days))


def wchoice(d: dict):
    keys = list(d)
    return random.choices(keys, weights=[d[k] for k in keys])[0]


def lognorm(sigma):
    return math.exp(random.gauss(0, sigma))


TR_MAP = str.maketrans("çğıöşüəÇĞİÖŞÜƏ", "cgiosueCGIOSUE")


def slug(s):
    s = s.translate(TR_MAP)
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return "".join(ch for ch in s.lower() if ch.isalnum())


# ---------------------------------------------------------------- referans veriler
ULKELER = [  # id, ad, iso, pazar bölgesi, kullanıcı ağırlığı, faker locale
    (1, "Türkiye", "TR", "Türkiye", 76, "tr_TR"),
    (2, "Almanya", "DE", "Avrupa", 7, "de_DE"),
    (3, "Hollanda", "NL", "Avrupa", 3, "nl_NL"),
    (4, "Fransa", "FR", "Avrupa", 2, "fr_FR"),
    (5, "Birleşik Krallık", "GB", "Avrupa", 3, "en_GB"),
    (6, "Amerika Birleşik Devletleri", "US", "Kuzey Amerika", 3, "en_US"),
    (7, "Azerbaycan", "AZ", "Kafkasya ve Orta Asya", 4, "tr_TR"),
    (8, "Birleşik Arap Emirlikleri", "AE", "Orta Doğu", 2, "en_US"),
]
SEHIRLER_HAM = {
    1: {"İstanbul": 30, "Ankara": 12, "İzmir": 9, "Bursa": 5, "Antalya": 4, "Kocaeli": 4,
        "Konya": 3, "Adana": 3, "Gaziantep": 3, "Eskişehir": 3, "Kayseri": 2, "Mersin": 2,
        "Samsun": 2, "Trabzon": 2, "Diyarbakır": 2, "Sakarya": 2, "Denizli": 2,
        "Tekirdağ": 1, "Malatya": 1, "Erzurum": 1},
    2: {"Berlin": 4, "Köln": 3, "Münih": 2, "Frankfurt": 2, "Hamburg": 2},
    3: {"Amsterdam": 3, "Rotterdam": 2},
    4: {"Paris": 3, "Lyon": 1},
    5: {"Londra": 4, "Manchester": 1},
    6: {"New York": 2, "San Francisco": 2, "Austin": 1},
    7: {"Bakü": 4, "Gence": 1},
    8: {"Dubai": 3, "Abu Dabi": 1},
}
SEHIRLER = []  # (sehir_id, ulke_id, ad, ağırlık)
for uid, cities in SEHIRLER_HAM.items():
    for ad, w in cities.items():
        SEHIRLER.append((len(SEHIRLER) + 1, uid, ad, w))

# Paketler: id -> bilgiler. Fiyatlar TRY. Eski fiyatlar 01.07.2026 öncesi için.
PAKETLER = {
    1: dict(ad="Ücretsiz", aylik=0, yillik=0, token=75_000, mesaj=30, seviye=1, satista=True,
            aciklama="Solea Lite modeliyle temel sohbet. Günlük mesaj ve aylık token sınırı vardır."),
    2: dict(ad="Başlangıç", aylik=199, yillik=1990, token=400_000, mesaj=100, seviye=2, satista=False,
            aciklama="İlk dönem paketi. 01.07.2025 itibarıyla yeni satışa kapatıldı."),
    3: dict(ad="Plus", aylik=399, yillik=3990, token=1_500_000, mesaj=250, seviye=3, satista=True,
            aciklama="Bireysel kullanıcılar için: görsel üretme, kod yorumlayıcı ve dosya yükleme."),
    4: dict(ad="Pro", aylik=999, yillik=9990, token=6_000_000, mesaj=None, seviye=4, satista=True,
            aciklama="Yoğun kullanıcılar için tüm modeller, uzun bağlam ve öncelikli erişim."),
    5: dict(ad="Ekip", aylik=749, yillik=7490, token=4_000_000, mesaj=None, seviye=5, satista=True,
            aciklama="Kurumlar için kullanıcı başı fiyatlandırma, ortak çalışma alanı ve yönetim paneli."),
}
ESKI_FIYAT = {3: (349, 3490), 4: (899, 8990), 5: (649, 6490)}
OGRENCI_INDIRIM = 0.40  # Plus ve Pro'da

OZELLIKLER = [  # id, ad, açıklama, paketler
    (1, "Temel sohbet", "Metin tabanlı soru-cevap", [1, 2, 3, 4, 5]),
    (2, "Web araması", "Yanıtlarda güncel web kaynaklarını kullanma", [1, 2, 3, 4, 5]),
    (3, "Dosya yükleme", "PDF, Word ve tablo dosyalarını analiz etme", [2, 3, 4, 5]),
    (4, "Görsel üretme", "Metinden görsel oluşturma", [3, 4, 5]),
    (5, "Kod yorumlayıcı", "Kod çalıştırma ve veri analizi", [3, 4, 5]),
    (6, "Proje klasörleri", "Sohbetleri projelere göre düzenleme", [3, 4, 5]),
    (7, "Sesli sohbet", "Gerçek zamanlı sesli konuşma", [4, 5]),
    (8, "Uzun bağlam penceresi", "Çok uzun belgelerle çalışabilme", [4, 5]),
    (9, "Öncelikli erişim", "Yoğun saatlerde öncelikli yanıt", [4, 5]),
    (10, "API erişimi", "Geliştiriciler için API anahtarı", [4, 5]),
    (11, "Gelişmiş veri analizi", "Büyük veri setleri üzerinde analiz ve grafik", [4, 5]),
    (12, "Ekip yönetim paneli", "Üye ekleme, yetki ve kullanım raporları", [5]),
    (13, "Ortak çalışma alanı", "Ekip içinde paylaşılan sohbet ve dosyalar", [5]),
    (14, "Ajan modu (beta)", "Çok adımlı görevleri otomatik yürütme – henüz hiçbir pakette yok", []),
]

MODELLER = [  # id, ad, tür, girdi$/1M, çıktı$/1M, yayın, aktif, emeklilik
    (1, "Solea Lite", "metin", 0.10, 0.40, date(2025, 1, 1), True, None),
    (2, "Solea Classic", "metin", 1.00, 4.00, date(2025, 1, 1), False, date(2025, 10, 1)),
    (3, "Solea Pro", "metin", 1.50, 6.00, date(2025, 1, 1), True, None),
    (4, "Solea Coder", "kod", 2.00, 8.00, date(2025, 4, 1), True, None),
    (5, "Solea Vision", "gorsel", 3.00, 12.00, date(2025, 6, 1), True, None),
    (6, "Solea Ultra", "metin", 5.00, 25.00, date(2025, 9, 15), True, None),
    (7, "Solea Voice", "ses", 2.50, 10.00, date(2026, 3, 1), True, None),
]
MODEL = {m[0]: m for m in MODELLER}
PAKET_MODEL = {1: [1], 2: [1, 2, 3], 3: [1, 2, 3, 4, 5], 4: [1, 2, 3, 4, 5, 6, 7], 5: [1, 2, 3, 4, 5, 6, 7]}
MODEL_AGIRLIK = {
    1: {1: 1},
    2: {1: 3, 2: 4, 3: 3},
    3: {1: 2, 2: 2, 3: 5, 4: 2, 5: 1.5},
    4: {1: 1, 2: 1.5, 3: 4, 4: 3, 5: 2, 6: 4, 7: 1.5},
    5: {1: 1, 2: 1, 3: 4, 4: 3, 5: 1.5, 6: 3, 7: 1},
}
TOKEN_ISTEK = {"metin": (2400, 650), "kod": (3800, 1400), "gorsel": (900, 1800), "ses": (700, 800)}

IPTAL_NEDENLERI = {
    1: "Fiyat yüksek",
    2: "Kullanım ihtiyacı azaldı",
    3: "Rakip uygulamaya geçiş",
    4: "Token kotası yetersiz",
    5: "Teknik sorunlar",
    6: "Yanıt kalitesinden memnun değilim",
    7: "Geçici ara veriyorum",
    8: "Diğer",
}
NEDEN_AGIRLIK = {1: 26, 2: 22, 3: 15, 4: 5, 5: 8, 6: 11, 7: 9, 8: 4}
GERI_BILDIRIM = {
    1: ["Öğrenci bütçem için fazla.", "Fiyat artışından sonra devam etmeyeceğim.", "Bu fiyata değmiyor."],
    2: ["Projem bitti, şimdilik ihtiyacım yok.", "Ayda birkaç kez kullanıyorum, ücretsiz yetiyor."],
    3: ["İş yerinde başka bir araç kullanmaya başladık.", "Başka bir uygulama daha uygun fiyatlı."],
    4: ["Kotam ayın ortasında bitiyor.", "Uzun belgelerde kota hemen doluyor."],
    5: ["Yanıtlar sık sık yarıda kesiliyor.", "Mobil uygulama çok yavaş.", "Dosya yükleme sürekli hata veriyor."],
    6: ["Türkçe yanıtlar bazen tutarsız.", "Kod önerileri beklediğim kadar iyi değil."],
    7: ["Yaz tatilinde kullanmayacağım.", "Sınav dönemi bitince tekrar alırım."],
    8: ["Kişisel nedenler."],
}
ODEME_YONTEMLERI = {1: "Kredi kartı", 2: "Banka kartı", 3: "Dijital cüzdan", 4: "Havale/EFT"}

TALEP_KONULARI = {
    "odeme": ["Ödeme alınamadı hatası", "Kartım reddedildi", "Faturam iki kez kesildi", "İade talebi",
              "Öğrenci indirimi uygulanmadı"],
    "teknik": ["Yanıtlar yarıda kesiliyor", "Dosya yükleme başarısız", "Görsel üretme hata veriyor",
               "Uygulama çok yavaş", "Mobil uygulamada oturum kapanıyor", "Sesli sohbet çalışmıyor"],
    "hesap": ["Şifremi sıfırlayamıyorum", "E-posta adresimi değiştirmek istiyorum",
              "İki adımlı doğrulama sorunu", "Hesabımı kapatmak istiyorum", "Ekip üyesi ekleyemiyorum"],
    "kota": ["Token kotam erken doldu", "Günlük mesaj limitine takıldım", "Kota kullanımım yanlış görünüyor",
             "Kotamı artırabilir miyim?"],
    "diger": ["Yeni özellik önerisi", "Kurumsal fatura bilgisi", "Veri gizliliği hakkında soru",
              "API dokümantasyonu talebi"],
}

SEKTORLER = {"Yazılım": 9, "Finans": 5, "E-ticaret": 5, "Eğitim": 4, "Danışmanlık": 4, "Medya": 3,
             "Sağlık": 3, "Hukuk": 2, "Üretim": 3, "Lojistik": 2}

# ---------------------------------------------------------------- çıktı listeleri
rows = {k: [] for k in ["ulke", "sehir", "organizasyon", "kullanici", "paket", "ozellik", "paket_ozellik",
                        "ai_model", "paket_model", "abonelik", "paket_degisikligi", "iptal_nedeni",
                        "iptal_kaydi", "odeme_yontemi", "odeme", "kullanim_kaydi", "destek_talebi"]}
ids = {"kullanici": 0, "abonelik": 0, "degisiklik": 0, "odeme": 0, "kayit": 0, "talep": 0}


def nid(k):
    ids[k] += 1
    return ids[k]


fakers = {loc: Faker(loc) for loc in {"tr_TR", "de_DE", "nl_NL", "fr_FR", "en_GB", "en_US"}}
used_emails = set()


def make_email(ad, soyad, domain):
    base = f"{slug(ad)}.{slug(soyad)}"
    e = f"{base}@{domain}"
    while e in used_emails:
        e = f"{base}{isim_rng.randint(1, 999)}@{domain}"
    used_emails.add(e)
    return e


def pick_city(ulke_id=None):
    cand = [s for s in SEHIRLER if ulke_id is None or s[1] == ulke_id]
    return random.choices(cand, weights=[s[3] for s in cand])[0]


# Türkçe ve Azerbaycan isimleri Faker yerine yaygın isimlerden oluşan listelerden seçilir
# (Faker'ın tr_TR listesinde çok nadir kullanılan isimler var). İsimler ayrı bir rastgele
# sayı üreticisiyle seçildiği için verinin geri kalanı (abonelik, ödeme, kullanım) değişmez.
isim_rng = random.Random(2026)
TR_KADIN = """Ayşe Fatma Elif Zeynep Merve Esra Büşra Özge Ece Selin Deniz Cansu Gizem İrem Melis Dilara Ceren Burcu
Pınar Seda Gamze Tuğba Ebru Derya Aslı Damla Ezgi Nur Nazlı Begüm Sena Buse İlayda Defne Ecrin Eylül Zehra Hatice
Emine Sevgi Gül Sibel Yasemin Hülya Filiz Serap Leyla Melike Şeyma Kübra Rabia Beyza Aleyna Simge Tuba Neslihan
Gökçe Duygu Hande Yeşim Funda Arzu Didem Ayla Nilay Nisan Asya Azra Elçin Bahar Berna Canan Çiğdem Dilek Esin
Feride Gülşen Hilal Işıl Lale Meltem Müge Nihan Oya Özlem Pelin Sinem Şule Tülay Yağmur İpek Eda Hazal Gülay
Sevil Aylin Belgin Ezel Naz Ela Elif Sude Su Zeynep Hira Melek""".split()
TR_ERKEK = """Mehmet Mustafa Ahmet Ali Hüseyin Hasan İbrahim Murat Emre Burak Can Mert Kerem Efe Arda Emir Yusuf Ömer
Eren Barış Onur Serkan Volkan Cem Tolga Uğur Oğuz Kaan Berk Alper Gökhan Hakan Kemal Selim Tarık Ozan Sinan Umut
Yiğit Batuhan Furkan Enes Halil İsmail Osman Ramazan Recep Erkan Erdem Fatih Kadir Levent Orhan Serdar Taner
Tuncay Yasin Zafer Anıl Bora Cenk Doğan Egemen Ferhat Görkem Harun Ilgaz Koray Metin Okan Sarp Şahin Tamer Ufuk
Vedat Yavuz Alp Baran Çağan Doruk Ege Kuzey Aras Atlas Poyraz Taylan Erkin Oktay Sefa Tuna Mete Deniz Emirhan
Berkay Kağan Musa Selçuk""".split()
TR_SOYAD = """Yılmaz Kaya Demir Şahin Çelik Yıldız Yıldırım Öztürk Aydın Özdemir Arslan Doğan Kılıç Aslan Çetin Kara Koç
Kurt Özkan Şimşek Polat Özcan Korkmaz Çakır Erdoğan Yavuz Can Acar Şen Aktaş Güler Yalçın Güneş Bozkurt Bulut
Keskin Ünal Turan Gül Özer Işık Kaplan Avcı Sarı Tekin Taş Köse Yüksel Ateş Aksoy Güven Altun Karaca Tan Uçar
Akın Bilgin Duman Erdem Kocabaş Sönmez Uysal Toprak Ekinci Tuncer Akgül Karakaya Başaran Coşkun Demirci Er
Gündoğdu Kalkan Oral Önal Soylu Uzun Yaman Yazıcı Altıntaş Bayram Cengiz Çiftçi Durmaz Eren Gökçe Kahraman
Karataş Kaynak Orhan Özbek Savaş Sezer Tunç Ural Varol Zengin Akbulut Baysal Çakmak Dinç Ergin Gürel İnce Kaçar
Mutlu Okur Özgür Pehlivan Sağlam Temiz Ulusoy Yücel Akyol Tosun Eker Ay Çınar Kurtuluş Ercan Elmas""".split()
AZ_KADIN = "Aysel Leyla Günay Nigar Aynur Sevinc Lala Narmin Könül Ülviyye Səbinə Aytən Fidan Gülnar Nərgiz".split()
AZ_ERKEK = "Elvin Rauf Orxan Tural Kamran Elnur Rəşad Fərid Vüsal Nicat Ramil Samir Elçin Ruslan Anar".split()
AZ_SOYAD = "Əliyev Məmmədov Həsənov Hüseynov Quliyev İsmayılov Abbasov Rzayev Kərimov Süleymanov Nəsirov Cəfərov".split()


def make_person(ulke_id):
    loc = next(u[5] for u in ULKELER if u[0] == ulke_id)
    if ulke_id == 7:  # Azerbaycan
        kadin = isim_rng.random() < 0.5
        soyad = isim_rng.choice(AZ_SOYAD)
        return isim_rng.choice(AZ_KADIN if kadin else AZ_ERKEK), soyad + ("a" if kadin else "")
    if ulke_id in (2, 3) and random.random() < 0.5:  # Avrupa'daki Türk diasporası
        loc = "tr_TR"
    if loc == "tr_TR":
        ad = isim_rng.choice(TR_KADIN if isim_rng.random() < 0.5 else TR_ERKEK)
        return ad, isim_rng.choice(TR_SOYAD)
    f = fakers[loc]
    return f.first_name(), f.last_name()


# Kurum adları hayalidir (gerçek şirket adı kullanılmaz): önek + sektöre uygun ek + şirket türü
KURUM_ONEK = """Kuzey Mavi Atlas Doruk Pusula Yörünge Liman Anka Toros Ufuk Pera Kardelen Bulut Delta Vadi Meridyen
Rota Çınar Ada Ege Marmara Akdeniz Yıldız Işık Sarp Zirve Lodos Poyraz Kervan Defne Kule Köprü Tepe Vega
Orion Alfa Beta Kaşif Nehir Pınar""".split()
KURUM_EK = {
    "Yazılım": ["Yazılım", "Teknoloji", "Bilişim", "Dijital"], "Finans": ["Finans", "Yatırım", "Portföy"],
    "E-ticaret": ["Market", "E-Ticaret", "Online Satış"], "Eğitim": ["Akademi", "Eğitim Kurumları", "Kolej"],
    "Danışmanlık": ["Danışmanlık", "Strateji", "Yönetim Danışmanlığı"], "Medya": ["Medya", "Yapım", "İletişim"],
    "Sağlık": ["Sağlık Grubu", "Klinik", "Tıp Merkezi"], "Hukuk": ["Hukuk Bürosu", "Avukatlık Ortaklığı"],
    "Üretim": ["Sanayi", "Makine", "Tekstil"], "Lojistik": ["Lojistik", "Taşımacılık"],
}
kullanilan_kurum = set()


def kurum_adi(sektor):
    while True:
        tur = "" if sektor == "Hukuk" else " " + isim_rng.choice(["A.Ş.", "Ltd. Şti."])
        ad = f"{isim_rng.choice(KURUM_ONEK)} {isim_rng.choice(KURUM_EK[sektor])}{tur}"
        if ad not in kullanilan_kurum:
            kullanilan_kurum.add(ad)
            return ad


# ---------------------------------------------------------------- fiyat ve ödeme
def fiyat(paket_id, periyot, d, ogrenci):
    p = PAKETLER[paket_id]
    if d < PRICE_HIKE and paket_id in ESKI_FIYAT:
        aylik, yillik = ESKI_FIYAT[paket_id]
    else:
        aylik, yillik = p["aylik"], p["yillik"]
    t = aylik if periyot == "aylik" else yillik
    if ogrenci and paket_id in (3, 4):
        t = t * (1 - OGRENCI_INDIRIM)
    return round(t, 2)


def yeni_abonelik(u, paket_id, periyot, d):
    a = dict(abonelik_id=nid("abonelik"), kullanici_id=u["kullanici_id"], paket_id=paket_id,
             odeme_periyodu=periyot, baslangic_tarihi=d, bitis_tarihi=None, durum="aktif",
             otomatik_yenileme=True)
    rows["abonelik"].append(a)
    return a


def destek(u, d, kategori, oncelik=None):
    if d > END:
        return
    olus = datetime.combine(d, datetime.min.time()) + timedelta(minutes=random.randint(8 * 60, 23 * 60))
    if olus > NOW:
        olus = NOW - timedelta(hours=random.randint(1, 8))
    if oncelik is None:
        oncelik = {"odeme": "yuksek", "teknik": "normal", "hesap": "normal", "kota": "normal",
                   "diger": "dusuk"}[kategori]
        if random.random() < 0.2:
            oncelik = random.choice(["dusuk", "normal", "yuksek"])
    medyan = {"yuksek": 6, "normal": 22, "dusuk": 60}[oncelik]
    kapanis = olus + timedelta(hours=max(0.5, medyan * lognorm(0.8)))
    if kapanis <= NOW:
        durum = "cozuldu"
    else:
        durum, kapanis = ("islemde" if random.random() < 0.6 else "acik"), None
    rows["destek_talebi"].append(dict(
        talep_id=nid("talep"), kullanici_id=u["kullanici_id"], kategori=kategori,
        konu=random.choice(TALEP_KONULARI[kategori]), oncelik=oncelik, durum=durum,
        olusturma_tarihi=olus.strftime("%Y-%m-%d %H:%M:%S"),
        kapanis_tarihi=kapanis.strftime("%Y-%m-%d %H:%M:%S") if kapanis else None))


# ---------------------------------------------------------------- kullanım üretimi
def mevcut_modeller(paket_id, d, sektor=None):
    w = {}
    for mid, ag in MODEL_AGIRLIK[paket_id].items():
        m = MODEL[mid]
        if m[5] <= d and (m[7] is None or d < m[7]):
            w[mid] = ag * (3 if (sektor == "Yazılım" and mid == 4) else 1)
    return w


def kullanim_uret(u, paket_id, a, b, ctx):
    """[a, b) aralığında günlük kullanım kayıtları üretir. Kota doldu mu döndürür.
    Token kotası takvim ayı bazındadır: ay içinde kota dolunca ayın geri kalanında kullanım olmaz."""
    if ctx["uyuyan"]:
        return False
    p = PAKETLER[paket_id]
    taban_aktiflik = {1: 0.16, 2: 0.30, 3: 0.42, 4: 0.60, 5: 0.50}[paket_id]
    taban_istek = {1: 4, 2: 8, 3: 12, 4: 20, 5: 15}[paket_id]
    ay_token = ctx.setdefault("ay_token", {})
    kota_doldu = False
    d = a
    while d < b and d <= END:
        anahtar = (d.year, d.month)
        if ay_token.get(anahtar, 0) >= p["token"]:  # bu ayın kotası dolmuş
            d = add_months(date(d.year, d.month, 1), 1)
            continue
        akt = taban_aktiflik * ctx["aktiflik"]
        if ctx["ogrenci"] and d.month in (7, 8):
            akt *= 0.55
        if paket_id == 5:
            akt *= 1.3 if d.weekday() < 5 else 0.3
        elif d.weekday() >= 5:
            akt *= 0.8
        if random.random() < min(akt, 0.97):
            modeller = mevcut_modeller(paket_id, d, ctx.get("sektor"))
            istek = max(1, round(taban_istek * ctx["yogunluk"] * lognorm(0.45)))
            if p["mesaj"]:
                istek = min(istek, p["mesaj"])
            k = min(len(modeller), random.choices([1, 2, 3], weights=[6, 3, 1])[0])
            secilen = []
            pool = dict(modeller)
            for _ in range(k):
                m = wchoice(pool)
                secilen.append(m)
                del pool[m]
            paylar = [random.random() + 0.2 for _ in secilen]
            for m, pay in zip(secilen, paylar):
                n = max(1, round(istek * pay / sum(paylar)))
                gi, ci = TOKEN_ISTEK[MODEL[m][2]]
                girdi = round(n * gi * lognorm(0.35))
                cikti = round(n * ci * lognorm(0.35))
                kalan = p["token"] - ay_token.get(anahtar, 0)
                if girdi + cikti >= kalan:  # kota bu istekte doluyor: kalan kadarına izin verilir
                    oran = kalan / (girdi + cikti)
                    n, girdi, cikti = max(1, round(n * oran)), round(girdi * oran), round(cikti * oran)
                    kota_doldu = True
                if girdi + cikti > 0:
                    rows["kullanim_kaydi"].append(dict(
                        kayit_id=nid("kayit"), kullanici_id=u["kullanici_id"], model_id=m, tarih=d,
                        istek_sayisi=n, girdi_token=girdi, cikti_token=cikti))
                ay_token[anahtar] = ay_token.get(anahtar, 0) + girdi + cikti
                if ay_token[anahtar] >= p["token"]:
                    break
        d += timedelta(days=1)
    return kota_doldu


# ---------------------------------------------------------------- iptal / bitiş
def iptal_et(a, u, iptal_tarihi, bitis, neden=None, fiyat_etkisi=False):
    a["durum"], a["bitis_tarihi"], a["otomatik_yenileme"] = "iptal", bitis, False
    if neden is None:
        w = dict(NEDEN_AGIRLIK)
        if fiyat_etkisi:
            w[1] *= 2.5
        if u["ogrenci_mi"]:
            w[1] *= 1.6
            w[7] *= 1.8
        neden = wchoice(w)
    rows["iptal_kaydi"].append(dict(
        abonelik_id=a["abonelik_id"], neden_id=neden, iptal_tarihi=iptal_tarihi,
        geri_bildirim=random.choice(GERI_BILDIRIM[neden]) if random.random() < 0.55 else None))
    return neden


def odeme_yap(a, u, paket_id, periyot, d, yontem):
    """Dönem başı tahsilat. 'ok', 'iade' veya 'basarisiz' döndürür."""
    donem_bitis = add_months(d, 1 if periyot == "aylik" else 12)
    tutar = fiyat(paket_id, periyot, d, u["ogrenci_mi"])

    def satir(durum, gun):
        rows["odeme"].append(dict(
            odeme_id=nid("odeme"), abonelik_id=a["abonelik_id"], yontem_id=yontem, tutar=tutar,
            para_birimi="TRY", odeme_tarihi=min(d + timedelta(days=gun), END), donem_baslangic=d,
            donem_bitis=donem_bitis, durum=durum))

    hata = 0.05 if yontem == 2 else 0.03
    if random.random() < hata:
        satir("basarisiz", 0)
        if random.random() < 0.3:
            destek(u, d + timedelta(days=random.randint(0, 2)), "odeme", "yuksek")
        if random.random() < 0.82:
            satir("basarili", 2)
            return "ok"
        return "basarisiz"
    if random.random() < 0.006:
        satir("iade", 0)
        if random.random() < 0.7:
            destek(u, d + timedelta(days=1), "odeme", "yuksek")
        return "iade"
    satir("basarili", 0)
    return "ok"


# ---------------------------------------------------------------- bireysel kullanıcı simülasyonu
def kayit_tarihi_sec():
    aylar = []
    d = START
    while d <= END:
        i = (d.year - START.year) * 12 + d.month - 1
        w = 1 + i * 0.16
        if d.month in (9, 10):
            w *= 1.35
        if d.month in (7, 8):
            w *= 0.85
        aylar.append((d, w))
        d = add_months(d, 1)
    ay = random.choices([a for a, _ in aylar], weights=[w for _, w in aylar])[0]
    son = min(add_months(ay, 1) - timedelta(days=1), END)
    return rand_date(ay, son)


def yeni_kullanici(ulke_id, sehir_id, kayit, org_id=None, org_slug=None, ogrenci=False):
    ad, soyad = make_person(ulke_id)
    if org_slug:
        domain = f"{org_slug}.example.com"
    elif ogrenci:
        domain = "ogr.example.edu.tr"
    else:
        domain = random.choice(["example.com", "example.net", "example.org"])
    u = dict(kullanici_id=nid("kullanici"), ad=ad, soyad=soyad, eposta=make_email(ad, soyad, domain),
             sehir_id=sehir_id, organizasyon_id=org_id, ogrenci_mi=ogrenci, kayit_tarihi=kayit,
             hesap_durumu="aktif")
    rows["kullanici"].append(u)
    return u


def simulate_individual():
    ulke = random.choices(ULKELER, weights=[x[4] for x in ULKELER])[0]
    sehir = pick_city(ulke[0])
    ogrenci = ulke[0] == 1 and random.random() < 0.22
    kayit = kayit_tarihi_sec()
    u = yeni_kullanici(ulke[0], sehir[0], kayit, ogrenci=ogrenci)
    ctx = dict(aktiflik=min(lognorm(0.45), 3), yogunluk=lognorm(0.7), ogrenci=ogrenci,
               uyuyan=random.random() < 0.08)  # %8'i kayıt olup hiç kullanmaz
    yontem = wchoice({1: 55, 2: 25, 3: 15, 4: 5})

    # ilk paket
    r = random.random()
    if r < 0.78:
        paket = 1
    elif r < 0.90:
        paket = 3
    elif r < 0.95:
        paket = 4
    else:
        paket = 2 if kayit < BASLANGIC_STOP else 3
    periyot = "yillik" if paket in (3, 4) and random.random() < 0.18 else "aylik"
    a = yeni_abonelik(u, paket, periyot, kayit)
    d, adim, kota_doldu, geri_donen = kayit, 0, False, False

    while d <= END:
        nxt = add_months(d, 1)
        # --- dönem başı ödeme
        if paket != 1 and (periyot == "aylik" or adim % 12 == 0):
            s = odeme_yap(a, u, paket, periyot, d, yontem)
            if s == "basarisiz":
                a["durum"], a["bitis_tarihi"], a["otomatik_yenileme"] = "sona_erdi", d, False
                if random.random() < 0.25:
                    u["hesap_durumu"] = "askida"
                    return
                paket, periyot, adim = 1, "aylik", 0
                d = d + timedelta(days=1)
                if d > END:
                    return
                a = yeni_abonelik(u, 1, "aylik", d)
                continue
            if s == "iade":
                it = min(d + timedelta(days=random.randint(1, 6)), END)
                iptal_et(a, u, it, it, neden=random.choice([1, 6, 5]))
                paket, periyot, adim = 1, "aylik", 0
                d = it + timedelta(days=1)
                if d > END:
                    return
                a = yeni_abonelik(u, 1, "aylik", d)
                continue
        # --- dönem içi kullanım
        kota_doldu = kullanim_uret(u, paket, d, nxt, ctx)
        if kota_doldu and random.random() < 0.18:
            destek(u, rand_date(d, min(nxt, END)), "kota")
        if random.random() < (0.004 if paket == 1 else 0.012):
            destek(u, rand_date(d, min(nxt, END)), random.choice(["teknik", "teknik", "hesap", "diger"]))
        if nxt > END:
            break

        # --- dönem sonu kararları
        fiyat_etkisi = PRICE_HIKE <= nxt < add_months(PRICE_HIKE, 3)
        yaz = ogrenci and nxt.month in (7, 8)
        r = random.random()
        degisim = None
        if paket == 1:
            p_up = (0.032 if not geri_donen else 0.02) * (3.0 if kota_doldu else 1) * (1.3 if ogrenci else 1)
            if ctx["uyuyan"]:
                if r < 0.015:  # kullanmayan hesabın kapatılması
                    a["durum"], a["bitis_tarihi"] = "sona_erdi", nxt - timedelta(days=1)
                    u["hesap_durumu"] = "kapali"
                    if random.random() < 0.5:
                        destek(u, rand_date(d, nxt), "hesap", "dusuk")
                    return
            elif r < p_up:
                degisim = 3 if random.random() < 0.8 else 4
            elif r < p_up + (0.16 if (nxt - kayit).days < 100 else 0.035):
                ctx["uyuyan"] = True  # kullanıcı ilgisini kaybetti (ilk aylarda daha olası)
        elif periyot == "yillik" and adim % 12 != 11:
            pass  # yıllık abonelikte dönem ortasında değişiklik yok
        else:
            yillik_carpan = 0.22 / 0.05 if periyot == "yillik" else 1
            if paket == 2:
                p_cancel = 0.05
                if nxt >= BASLANGIC_STOP and r < 0.15:
                    degisim = 3
            elif paket == 3:
                p_cancel = 0.05 + (0.025 if fiyat_etkisi else 0) + (0.03 if yaz else 0) + (0.02 if ogrenci else 0)
                if r < (0.022 * (4 if kota_doldu else 1)):
                    degisim = 4
            else:  # Pro
                p_cancel = 0.033 + (0.02 if fiyat_etkisi else 0) + (0.03 if yaz else 0)
                if r < 0.02:
                    degisim = 3
            if degisim is None:
                p_cancel *= yillik_carpan if periyot == "yillik" else 1
                if kota_doldu and paket == 3:
                    p_cancel += 0.02
                if random.random() < p_cancel:
                    neden = 4 if (kota_doldu and random.random() < 0.5) else None
                    if neden is None and random.random() < 0.3 and rows["destek_talebi"] and \
                            rows["destek_talebi"][-1]["kullanici_id"] == u["kullanici_id"] and \
                            rows["destek_talebi"][-1]["kategori"] == "teknik":
                        neden = 5
                    it = rand_date(d, nxt - timedelta(days=1))
                    iptal_et(a, u, it, nxt - timedelta(days=1), neden=neden, fiyat_etkisi=fiyat_etkisi)
                    if random.random() < 0.85:
                        paket, periyot, adim, geri_donen = 1, "aylik", 0, True
                        ctx["uyuyan"] = random.random() < 0.45
                        a = yeni_abonelik(u, 1, "aylik", nxt)
                        d = nxt
                        continue
                    return

        if degisim and degisim != paket:
            tip = "yukseltme" if PAKETLER[degisim]["seviye"] > PAKETLER[paket]["seviye"] else "dusurme"
            rows["paket_degisikligi"].append(dict(
                degisiklik_id=nid("degisiklik"), abonelik_id=a["abonelik_id"], eski_paket_id=paket,
                yeni_paket_id=degisim, degisiklik_tarihi=nxt, degisiklik_tipi=tip))
            if paket == 1 and random.random() < 0.12:
                periyot = "yillik"
                a["odeme_periyodu"] = "yillik"
            paket = degisim
            a["paket_id"] = paket
            adim = 0
        else:
            adim += 1
        d = nxt


# ---------------------------------------------------------------- organizasyonlar (Ekip paketi)
def simulate_org(org_id):
    f = fakers["tr_TR"]
    sektor = wchoice(SEKTORLER)
    ulke_id = 1 if random.random() < 0.88 else random.choice([2, 3, 5, 7])
    sehir = pick_city(ulke_id)
    ad = kurum_adi(sektor)
    org_slug = slug(ad.split()[0])[:15] + str(org_id)
    kayit = rand_date(date(2025, 3, 1), date(2026, 11, 15))
    rows["organizasyon"].append(dict(organizasyon_id=org_id, ad=ad, vergi_no=f"{random.randint(10**9, 10**10 - 1)}",
                                     sektor=sektor, sehir_id=sehir[0], kayit_tarihi=kayit))
    periyot = "yillik" if random.random() < 0.4 else "aylik"
    yontem = 4 if random.random() < 0.5 else 1
    # kurum ne zaman ayrılıyor?
    churn, d, k = None, kayit, 0
    while d <= END:
        d = add_months(d, 1)
        k += 1
        if d > END:
            break
        p = (0.15 if k % 12 == 0 else 0) if periyot == "yillik" else 0.018
        if PRICE_HIKE <= d < add_months(PRICE_HIKE, 3):
            p *= 1.8
        if random.random() < p:
            churn = d
            break
    churn_neden = wchoice({1: 4, 3: 4, 2: 3, 6: 1})
    ilk = random.choices([3, 5, 8, 12, 20, 30], weights=[5, 6, 5, 3, 2, 1])[0]
    katilim = [rand_date(kayit, kayit + timedelta(days=20)) for _ in range(ilk)]
    d = kayit
    while d <= min(END, churn or END):
        if random.random() < 0.07:
            katilim += [rand_date(d, add_months(d, 1)) for _ in range(random.randint(1, 3))]
        d = add_months(d, 1)
    for kt in katilim:
        if kt > END or (churn and kt >= churn):
            continue
        u = yeni_kullanici(ulke_id, sehir[0] if random.random() < 0.85 else pick_city(ulke_id)[0], kt,
                           org_id=org_id, org_slug=org_slug)
        ctx = dict(aktiflik=min(lognorm(0.4), 2.5), yogunluk=lognorm(0.6), ogrenci=False,
                   uyuyan=random.random() < 0.04, sektor=sektor)
        a = yeni_abonelik(u, 5, periyot, kt)
        d, adim = kt, 0
        while d <= END:
            nxt = add_months(d, 1)
            if periyot == "aylik" or adim % 12 == 0:
                s = odeme_yap(a, u, 5, periyot, d, yontem)
                if s != "ok":
                    a["durum"], a["bitis_tarihi"], a["otomatik_yenileme"] = "sona_erdi", d, False
                    break
            bitis_sinir = min(nxt, churn) if churn else nxt
            kullanim_uret(u, 5, d, bitis_sinir, ctx)
            if random.random() < 0.01:
                destek(u, rand_date(d, min(nxt, END)), random.choice(["teknik", "hesap", "hesap", "diger"]))
            if churn and nxt >= churn:
                iptal_et(a, u, max(kt, churn - timedelta(days=random.randint(1, 5))), churn - timedelta(days=1),
                         neden=churn_neden)
                if random.random() < 0.4:  # bir kısmı bireysel ücretsiz devam eder
                    na = yeni_abonelik(u, 1, "aylik", churn)
                    ctx["uyuyan"] = random.random() < 0.5
                    dd = churn
                    while dd <= END:
                        kullanim_uret(u, 1, dd, add_months(dd, 1), ctx)
                        dd = add_months(dd, 1)
                break
            if nxt > END:
                break
            if random.random() < 0.01:  # üye kurumdan ayrıldı, koltuk kaldırıldı
                a["durum"], a["bitis_tarihi"], a["otomatik_yenileme"] = "sona_erdi", nxt - timedelta(days=1), False
                break
            adim += 1
            d = nxt


# ---------------------------------------------------------------- çalıştır
def main():
    for uid, ad, iso, bolge, _, _ in ULKELER:
        rows["ulke"].append(dict(ulke_id=uid, ad=ad, iso_kod=iso, bolge=bolge))
    for sid, uid, ad, _ in SEHIRLER:
        rows["sehir"].append(dict(sehir_id=sid, ulke_id=uid, ad=ad))
    for pid, p in PAKETLER.items():
        rows["paket"].append(dict(paket_id=pid, ad=p["ad"], aylik_ucret=p["aylik"], yillik_ucret=p["yillik"],
                                  aylik_token_kotasi=p["token"], gunluk_mesaj_limiti=p["mesaj"],
                                  seviye=p["seviye"], satista_mi=p["satista"], aciklama=p["aciklama"]))
    for oid, ad, acik, paketler in OZELLIKLER:
        rows["ozellik"].append(dict(ozellik_id=oid, ad=ad, aciklama=acik))
        for pid in paketler:
            rows["paket_ozellik"].append(dict(paket_id=pid, ozellik_id=oid))
    for mid, ad, tur, gm, cm, yayin, aktif, _ in MODELLER:
        rows["ai_model"].append(dict(model_id=mid, ad=ad, tur=tur, girdi_maliyet_milyon=gm,
                                     cikti_maliyet_milyon=cm, yayin_tarihi=yayin, aktif_mi=aktif))
    for pid, ms in PAKET_MODEL.items():
        for mid in ms:
            rows["paket_model"].append(dict(paket_id=pid, model_id=mid))
    for nid_, ad in IPTAL_NEDENLERI.items():
        rows["iptal_nedeni"].append(dict(neden_id=nid_, ad=ad))
    for yid, ad in ODEME_YONTEMLERI.items():
        rows["odeme_yontemi"].append(dict(yontem_id=yid, ad=ad))

    for org_id in range(1, N_ORG + 1):
        simulate_org(org_id)
    for _ in range(N_INDIVIDUAL):
        simulate_individual()

    kirli_veri_ekle()

    for tablo, liste in rows.items():
        if not liste:
            continue
        with open(OUT / f"{tablo}.csv", "w", newline="", encoding="utf-8") as fh:
            w = csv.DictWriter(fh, fieldnames=list(liste[0].keys()))
            w.writeheader()
            for r in liste:
                w.writerow({k: ("" if v is None else v) for k, v in r.items()})
        print(f"{tablo:20s} {len(liste):>8,} satır")


# ---------------------------------------------------------------- bilinçli hatalı kayıtlar
def kirli_veri_ekle():
    """Temizleme adımını göstermek için ham veriye az sayıda hatalı satır ekler.
    Bu satırların hiçbiri başka tablolar tarafından referans edilmez."""
    k = rows["kullanici"]
    ornekler = random.sample(k, 40)
    for u in ornekler[:20]:  # tekrarlı kayıt: aynı e-posta, farklı yazım
        c = dict(u, kullanici_id=nid("kullanici"), eposta="  " + u["eposta"].upper() + " ")
        k.append(c)
    for u in ornekler[20:30]:  # zorunlu alan eksik
        k.append(dict(u, kullanici_id=nid("kullanici"), ad="", eposta="eksik" + str(ids["kullanici"]) + "@example.com"))
    for u in ornekler[30:38]:  # geçersiz e-posta
        k.append(dict(u, kullanici_id=nid("kullanici"), eposta=slug(u["ad"]) + "@"))
    for u in ornekler[38:40]:  # gelecekteki kayıt tarihi
        k.append(dict(u, kullanici_id=nid("kullanici"), eposta="gelecek" + str(ids["kullanici"]) + "@example.com",
                      kayit_tarihi=date(2027, 3, 1)))
    for u in random.sample(k[:-40], 25):  # baştaki/sondaki boşluklar (düzeltilebilir hata)
        u["ad"] = "  " + u["ad"] + " "

    kk = rows["kullanim_kaydi"]
    ornek = random.sample(kk, 75)
    for r in ornek[:40]:
        kk.append(dict(r))  # birebir tekrar
    for r in ornek[40:55]:
        kk.append(dict(r, kayit_id=nid("kayit"), tarih=r["tarih"] + timedelta(days=400), girdi_token=-r["girdi_token"]))
    for r in ornek[55:65]:
        kk.append(dict(r, kayit_id=nid("kayit"), kullanici_id=999999))  # olmayan kullanıcı
    for r in ornek[65:75]:
        kk.append(dict(r, kayit_id=nid("kayit"), tarih=date(2027, 1, 15)))  # gelecek tarih

    od = rows["odeme"]
    ornek = random.sample([o for o in od if o["durum"] == "basarili"], 23)
    for o in ornek[:10]:
        od.append(dict(o, odeme_id=nid("odeme"), tutar=-o["tutar"], durum="basarisiz"))
    for o in ornek[10:15]:
        od.append(dict(o, odeme_id=nid("odeme"), donem_bitis=o["donem_baslangic"] - timedelta(days=30), durum="basarisiz"))
    for o in ornek[15:23]:
        od.append(dict(o, odeme_id=nid("odeme")))  # aynı dönemin ikinci başarılı tahsilatı


if __name__ == "__main__":
    main()
