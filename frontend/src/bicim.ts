// Sayı, para ve tarih biçimlendirme (Türkçe)

export function formatTurkishCurrencyCompact(amount: number): { value: string; unit: string } {
  const a = Number(amount) || 0;
  if (a === 0) return { value: '₺0', unit: '' };
  const isaret = a < 0 ? '−' : '';
  const m = Math.abs(a);
  if (m >= 1000000) {
    const mn = m / 1000000;
    return { value: `${isaret}₺${mn.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`, unit: 'mn' };
  }
  if (m >= 1000) return { value: `${isaret}₺${Math.round(m / 1000).toLocaleString('tr-TR')}`, unit: 'bin' };
  return { value: `${isaret}₺${Math.round(m).toLocaleString('tr-TR')}`, unit: '' };
}

export const tlKisa = (a: number) => {
  const c = formatTurkishCurrencyCompact(a);
  return c.unit ? `${c.value} ${c.unit}` : c.value;
};

export const tl = (a: number | null | undefined, kurus = true) =>
  a === null || a === undefined
    ? '–'
    : '₺' + Number(a).toLocaleString('tr-TR', { minimumFractionDigits: kurus ? 2 : 0, maximumFractionDigits: kurus ? 2 : 0 });

export const formatTurkishInt = (n: number | null | undefined) =>
  n === null || n === undefined ? '–' : Math.round(Number(n)).toLocaleString('tr-TR');

export const yuzde = (n: number | null | undefined, basamak = 1) =>
  n === null || n === undefined ? '–' : '%' + Number(n).toLocaleString('tr-TR', { maximumFractionDigits: basamak });

const AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
export const ayAdi = (yyyymm: string, yilli = false) => {
  const [y, m] = yyyymm.split('-');
  return AYLAR[Number(m) - 1] + (yilli ? ` ${y}` : '');
};

export const tarih = (s: string | null | undefined, saatli = false) => {
  if (!s) return '–';
  const d = new Date(s.length <= 10 ? s + 'T00:00:00' : s.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return s;
  const g = d.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return saatli ? `${g} ${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}` : g;
};

/** Veri setinin son gününe göre "bugün / dün / 5 gün önce" */
export const gorece = (s: string | null | undefined, referans: string) => {
  if (!s) return 'hiç kullanmadı';
  const fark = Math.round((new Date(referans).getTime() - new Date(s.slice(0, 10)).getTime()) / 86400000);
  if (fark <= 0) return 'bugün';
  if (fark === 1) return 'dün';
  if (fark < 30) return `${fark} gün önce`;
  if (fark < 365) return `${Math.round(fark / 30)} ay önce`;
  return `${Math.round(fark / 365)} yıl önce`;
};

export const DURUM_ADI: Record<string, string> = {
  aktif: 'Aktif', iptal: 'İptal', sona_erdi: 'Sona erdi', askida: 'Askıda', kapali: 'Kapalı',
  basarili: 'Başarılı', basarisiz: 'Başarısız', iade: 'İade', acik: 'Açık', islemde: 'İşlemde',
  cozuldu: 'Çözüldü', yuksek: 'Yüksek', normal: 'Normal', dusuk: 'Düşük',
  aylik: 'Aylık', yillik: 'Yıllık', odeme: 'Ödeme', teknik: 'Teknik', hesap: 'Hesap', kota: 'Kota', diger: 'Diğer',
};
export const DURUM_RENK: Record<string, string> = {
  aktif: 'text-emerald-300', basarili: 'text-emerald-300', cozuldu: 'text-emerald-300',
  iptal: 'text-rose-300', basarisiz: 'text-rose-300', yuksek: 'text-rose-300',
  askida: 'text-amber-300', islemde: 'text-amber-300', iade: 'text-amber-300', normal: 'text-amber-200',
  sona_erdi: 'text-slate-400', kapali: 'text-slate-400', dusuk: 'text-slate-400', acik: 'text-sky-300',
};
