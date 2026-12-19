"""
Veritabanı erişim katmanı (Microsoft SQL Server, pyodbc)
========================================================
* Bağlantı: Windows kimlik doğrulaması (SSMS'teki gibi). Sunucu adı SOLEA_SQL_SERVER
  ortam değişkeniyle verilebilir; verilmezse sırayla localhost, localhost\\SQLEXPRESS
  ve (localdb)\\MSSQLLocalDB denenir. ODBC sürücüsü de otomatik seçilir.
  Kullanıcı adı / şifre ile bağlanmak için SOLEA_SQL_USER ve SOLEA_SQL_PASSWORD verilebilir.
* Tüm sorgular parametrelidir: SQL'deki @ad yer tutucuları sürücüye ayrı değer olarak
  gönderilir (? parametreleri). Kullanıcı girdisi SQL metnine hiçbir zaman eklenmez.
* Veri değiştiren işlemler sorgular.py'deki CRUD kataloğundan kodla çağrılır;
  böylece raporda/panelde gösterilen SQL ile çalışan SQL birebir aynıdır.
* Veritabanının reddettiği işlemler (UNIQUE, CHECK, FK ...) kullanıcıya
  anlaşılır Türkçe mesajlarla gösterilir.
"""
import os
import re
import time
from decimal import Decimal

import pyodbc

from sorgular import CRUD_SORGULARI, SELECT_SORGULARI, komutlara_ayir

VERITABANI = os.environ.get("SOLEA_SQL_DATABASE", "SoleaAI")
CRUD = {c["kod"]: c for c in CRUD_SORGULARI}
SORGU = {s["no"]: s for s in SELECT_SORGULARI}
_secilen_sunucu = None


class IsKuraliHatasi(Exception):
    """Uygulama ya da veritabanı tarafından reddedilen işlem (kullanıcıya gösterilir)."""


class BaglantiHatasi(Exception):
    """SQL Server'a bağlanılamadı."""


# ---------------------------------------------------------------- bağlantı
def surucu():
    """Kurulu en yeni SQL Server ODBC sürücüsünü seçer."""
    kurulu = pyodbc.drivers()
    for ad in ("ODBC Driver 18 for SQL Server", "ODBC Driver 17 for SQL Server", "ODBC Driver 13 for SQL Server",
               "FreeTDS"):
        if ad in kurulu:
            return ad
    raise BaglantiHatasi(
        "SQL Server için ODBC sürücüsü bulunamadı. Microsoft'un 'ODBC Driver 18 for SQL Server' "
        "kurulum dosyasını indirip kurun. Kurulu sürücüler: " + (", ".join(kurulu) or "yok"))


def baglanti_dizesi(sunucu, veritabani=None):
    parcalar = [f"DRIVER={{{surucu()}}}", f"SERVER={sunucu}", f"DATABASE={veritabani or VERITABANI}",
                "TrustServerCertificate=yes", "Encrypt=no"]
    if os.environ.get("SOLEA_SQL_USER"):
        parcalar += [f"UID={os.environ['SOLEA_SQL_USER']}", f"PWD={os.environ.get('SOLEA_SQL_PASSWORD', '')}"]
    else:
        parcalar.append("Trusted_Connection=yes")
    return ";".join(parcalar) + ";"


def aday_sunucular():
    if os.environ.get("SOLEA_SQL_SERVER"):
        return [os.environ["SOLEA_SQL_SERVER"]]
    return ["localhost", r"localhost\SQLEXPRESS", r"(localdb)\MSSQLLocalDB"]


def baglan(veritabani=None, autocommit=False):
    """Çalışan sunucuyu bir kez bulur, sonraki bağlantılarda onu kullanır."""
    global _secilen_sunucu
    adaylar = [_secilen_sunucu] if _secilen_sunucu else aday_sunucular()
    hatalar = []
    for sunucu in adaylar:
        try:
            conn = pyodbc.connect(baglanti_dizesi(sunucu, veritabani), autocommit=autocommit, timeout=5)
            _secilen_sunucu = sunucu
            conn.timeout = 30  # tek bir sorgu en fazla 30 sn
            return conn
        except pyodbc.Error as e:
            hatalar.append(f"  {sunucu}: {e.args[-1] if e.args else e}")
    raise BaglantiHatasi("SQL Server'a bağlanılamadı. Denenen sunucular:\n" + "\n".join(hatalar) +
                         "\nSunucu adınızı SSMS'in bağlantı penceresinden bakıp SOLEA_SQL_SERVER ile verin.")


def secilen_sunucu():
    return _secilen_sunucu


# ---------------------------------------------------------------- @parametre -> ? dönüştürücü
_PARAM = re.compile(r"(?<![@\w])@(\w+)")


def hazirla(sql, params=None):
    """'... WHERE a = @x AND b = @x' -> ('... WHERE a = ? AND b = ?', (x, x))
    Yalnızca params içinde adı geçen @değişkenler dönüştürülür. Değeri None olanların
    yerine NULL yazılır (bu bir kullanıcı girdisi değildir, SQL injection riski yoktur)."""
    params = params or {}
    degerler = []

    def degistir(m):
        ad = m.group(1)
        if ad not in params:
            return m.group(0)
        if params[ad] is None:  # NULL doğrudan yazılır: türü belirsiz NULL parametre sorun çıkarmasın
            return "NULL"
        degerler.append(params[ad])
        return "?"

    return _PARAM.sub(degistir, sql), tuple(degerler)


def _satirlar(cur):
    if not cur.description:
        return []
    kolonlar = [d[0] for d in cur.description]
    return [dict(zip(kolonlar, r)) for r in cur.fetchall()]


def sorgu(sql, params=None):
    metin, degerler = hazirla(sql, params)
    try:
        with baglan() as conn:
            cur = conn.cursor()
            cur.execute(metin, degerler)
            return _satirlar(cur)
    except pyodbc.Error as e:
        raise IsKuraliHatasi(hata_mesaji(e)) from e


def tek(sql, params=None):
    satirlar = sorgu(sql, params)
    return satirlar[0] if satirlar else None


def katalog_calistir(no, params):
    """Sorgu panelinden gelen SELECT sorgusunu çalıştırır: (kolonlar, satırlar, süre_ms)."""
    metin, degerler = hazirla(SORGU[no]["sql"], params)
    t = time.perf_counter()
    try:
        with baglan() as conn:
            cur = conn.cursor()
            cur.execute(metin, degerler)
            kolonlar = [d[0] for d in cur.description]
            satirlar = [dict(zip(kolonlar, r)) for r in cur.fetchall()]
    except pyodbc.Error as e:
        raise IsKuraliHatasi(hata_mesaji(e)) from e
    return kolonlar, satirlar, round((time.perf_counter() - t) * 1000)


def crud(kod, params):
    """CRUD kataloğundaki komut(lar)ı tek bir işlem (transaction) içinde çalıştırır.
    Döndürür: (etkilenen satır sayıları listesi, OUTPUT varsa ilk satır)."""
    etkilenen, donen = [], None
    conn = baglan()
    try:
        cur = conn.cursor()
        for komut in komutlara_ayir(CRUD[kod]["sql"]):
            metin, degerler = hazirla(komut, params)
            cur.execute(metin, degerler)
            if cur.description:  # OUTPUT INSERTED.... satırı döndü
                satir = cur.fetchone()
                donen = dict(zip([d[0] for d in cur.description], satir)) if satir else None
                etkilenen.append(1 if satir else 0)
            else:
                etkilenen.append(cur.rowcount)
        conn.commit()
    except pyodbc.Error as e:
        conn.rollback()
        raise IsKuraliHatasi(hata_mesaji(e)) from e
    finally:
        conn.close()
    return etkilenen, donen


# ---------------------------------------------------------------- hata mesajları
# Kısıt / indeks adına göre kullanıcıya gösterilecek açıklamalar (iş kuralları)
KISIT_MESAJLARI = {
    "uq_kullanici_eposta": "Bu e-posta adresiyle kayıtlı bir kullanıcı zaten var.",
    "chk_eposta_format": "E-posta adresi geçerli değil. ornek@alanadi.com biçiminde yazın.",
    "uq_tek_aktif_abonelik": "Bu kullanıcının zaten aktif bir aboneliği var. Yeni abonelik yerine mevcut "
                             "aboneliğin paketini değiştirin ya da önce iptal edin.",
    "chk_abonelik_tarih": "Bitiş tarihi başlangıç tarihinden önce olamaz.",
    "chk_aktif_bitis": "Aktif bir aboneliğin bitiş tarihi olamaz.",
    "uq_cift_tahsilat": "Bu abonelik dönemi için zaten başarılı bir ödeme var. Aynı dönem iki kez tahsil edilemez.",
    "chk_odeme_donem": "Dönem bitişi, dönem başlangıcından sonra olmalı.",
    "chk_odeme_tutar": "Ödeme tutarı negatif olamaz.",
    "chk_paket_aylik_ucret": "Aylık ücret negatif olamaz.",
    "chk_paket_yillik_ucret": "Yıllık ücret negatif olamaz.",
    "pk_paket_ozellik": "Bu özellik pakette zaten var.",
    "chk_farkli_paket": "Abonelik zaten bu pakette. Farklı bir paket seçin.",
    "pk_iptal_kaydi": "Bu abonelik daha önce iptal edilmiş.",
    "chk_talep_kapanis": "Kapanış tarihi oluşturma tarihinden önce olamaz.",
}


def hata_mesaji(e):
    metin = str(e.args[-1] if getattr(e, "args", None) else e)
    kisit = re.search(r"(?:constraint|index) ['\"]([\w.]+)['\"]", metin)
    ad = kisit.group(1).split(".")[-1] if kisit else None
    if ad in KISIT_MESAJLARI:
        return KISIT_MESAJLARI[ad]
    if "DELETE statement conflicted with the REFERENCE constraint" in metin:
        return ("Bu kayıt silinemez çünkü ona bağlı başka kayıtlar (abonelik, ödeme vb.) var. "
                "Veri bütünlüğünü korumak için önce bağlı kayıtları kaldırın.")
    if "FOREIGN KEY constraint" in metin:
        return "Seçilen ilişkili kayıt bulunamadı. Listeden geçerli bir değer seçin."
    if "Cannot insert the value NULL" in metin:
        kolon = re.search(r"column '(\w+)'", metin)
        return f"Zorunlu alan boş bırakılamaz: {kolon.group(1) if kolon else ''}."
    if "CHECK constraint" in metin:
        return "Girilen değer izin verilen aralıkta değil (ör. negatif sayı veya geçersiz durum)."
    if "duplicate key" in metin:
        return "Bu kayıt zaten mevcut."
    if "conversion" in metin.lower() and "date" in metin.lower():
        return "Tarih geçerli değil. GG.AA.YYYY biçiminde seçin."
    if "timeout" in metin.lower() or "HYT00" in metin:
        return "Sorgu çok uzun sürdü ve durduruldu. Filtreleri daraltıp tekrar deneyin."
    return "Veritabanı işlemi reddetti: " + re.sub(r"^(\[[^\]]*\])+\s*", "", metin)


def json_uyumlu(v):
    """Decimal ve tarih değerlerini JSON'a uygun biçime çevirir."""
    if isinstance(v, Decimal):
        return float(v)
    if hasattr(v, "isoformat"):
        return v.isoformat(sep=" ") if hasattr(v, "hour") else v.isoformat()
    return v
