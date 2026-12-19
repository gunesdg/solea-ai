// Destek talepleri: tasarımdaki liste görünümü + filtre, talep açma, çözme ve silme.
import { useState } from 'react';
import { Check, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api';
import { DURUM_ADI, tarih } from '../bicim';
import { paketRengi } from '../paketler';
import { Alan, Bos, Dugme, Durum, FormAltligi, GIRIS, HataKutusu, PANEL, Pencere, Sayfalama, Secim, Yukleniyor, useBildirim, useVeri } from '../ui';
import type { GorunumProps } from './ortak';

const KATEGORI: [string, string][] = [['odeme', 'Ödeme'], ['teknik', 'Teknik'], ['hesap', 'Hesap'], ['kota', 'Kota'], ['diger', 'Diğer']];

export default function Destek({ kullaniciAc, surum, veriDegisti }: GorunumProps) {
  const [q, setQ] = useState('');
  const [arama, setArama] = useState('');
  const [durum, setDurum] = useState('');
  const [kategori, setKategori] = useState('');
  const [oncelik, setOncelik] = useState('');
  const [sayfa, setSayfa] = useState(1);
  const [ekle, setEkle] = useState(false);
  const { veri, hata, yukleniyor, yenile } = useVeri<any>('/api/destek', { q: arama, durum, kategori, oncelik, sayfa, surum });
  const { islem, onayla } = useBildirim();
  const sifirla = () => { setQ(''); setArama(''); setDurum(''); setKategori(''); setOncelik(''); setSayfa(1); };
  const s1 = (f: (v: string) => void) => (v: string) => { f(v); setSayfa(1); };
  const tazele = () => { yenile(); veriDegisti(); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Destek talepleri</h1>
          <p className="text-sm text-slate-400 mt-1">Bekleyen talepler en üstte. Çözülen talepler çözüm süresiyle birlikte saklanır.</p>
        </div>
        <Dugme tur="ana" onClick={() => setEkle(true)}><Plus className="w-4 h-4" />Talep oluştur</Dugme>
      </div>

      <div className={`${PANEL} p-3.5 flex flex-wrap items-end gap-3`}>
        <form className="relative flex-1 min-w-[220px] max-w-md" onSubmit={(e) => { e.preventDefault(); setArama(q); setSayfa(1); }}>
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Konu veya kullanıcı ara…"
                 className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60" />
        </form>
        <Alan etiket="Durum"><Secim deger={durum} degistir={s1(setDurum)} secenekler={[['acik', 'Açık'], ['islemde', 'İşlemde'], ['cozuldu', 'Çözüldü']]} /></Alan>
        <Alan etiket="Kategori"><Secim deger={kategori} degistir={s1(setKategori)} secenekler={KATEGORI} /></Alan>
        <Alan etiket="Öncelik"><Secim deger={oncelik} degistir={s1(setOncelik)} secenekler={[['yuksek', 'Yüksek'], ['normal', 'Normal'], ['dusuk', 'Düşük']]} /></Alan>
        <Dugme tur="metin" onClick={sifirla}>Sıfırla</Dugme>
      </div>

      {hata ? <HataKutusu hata={hata} tekrar={yenile} /> : (
        <div className={`${PANEL} divide-y divide-white/[0.07] ${yukleniyor && veri ? 'opacity-60' : ''}`}>
          {!veri ? <Yukleniyor /> : veri.satirlar.length === 0 ? (
            <Bos baslik="Bu filtrelerle talep yok." aciklama="Filtreleri sıfırlayarak tüm talepleri görebilirsiniz." />
          ) : veri.satirlar.map((t: any) => (
            <div key={t.talep_id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="font-mono-num text-slate-300">TLP-{t.talep_id}</span><span>·</span>
                  <span style={{ color: paketRengi(t.paket) }} className="font-semibold">{t.paket ?? 'Aboneliği yok'}</span><span>·</span>
                  <button type="button" className="hover:text-amber-300 cursor-pointer" onClick={() => kullaniciAc(t.kullanici_id)}>{t.kullanici}</button><span>·</span>
                  <span>{DURUM_ADI[t.kategori]}</span>
                </div>
                <p className="text-sm font-semibold text-white">{t.konu}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                <Durum d={t.oncelik} />
                <Durum d={t.durum} />
                <span className="text-slate-400 font-mono-num" title="Açılış tarihi">{tarih(t.olusturma_tarihi, true)}</span>
                <span className="text-slate-500 font-mono-num" title={t.durum === 'cozuldu' ? 'Çözüm süresi' : 'Açık kaldığı süre'}>{t.saat} sa</span>
                {t.durum !== 'cozuldu' && (
                  <Dugme kucuk onClick={async () => { if (await islem(() => api.post(`/api/destek/${t.talep_id}/coz`))) tazele(); }}><Check className="w-3.5 h-3.5" />Çözüldü</Dugme>
                )}
                <Dugme kucuk tur="tehlike" aria-label="Talebi sil" onClick={async () => { if (await onayla(`TLP-${t.talep_id} silinsin mi?`)) { if (await islem(() => api.del(`/api/destek/${t.talep_id}`))) tazele(); } }}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Dugme>
              </div>
            </div>
          ))}
        </div>
      )}
      {veri && veri.toplam > 0 && <Sayfalama sayfa={veri.sayfa} son={veri.son} toplam={veri.toplam} degistir={setSayfa} />}

      <Pencere acik={ekle} kapat={() => setEkle(false)} baslik="Talep oluştur">
        <TalepFormu vazgec={() => setEkle(false)} bitti={(ok) => { if (ok) { setEkle(false); tazele(); } }} />
      </Pencere>
    </div>
  );
}

export function TalepFormu({ eposta, vazgec, bitti }: { eposta?: string; vazgec: () => void; bitti: (ok: boolean) => void }) {
  const [f, setF] = useState({ eposta: eposta ?? '', kategori: '', oncelik: 'normal', konu: '' });
  const [bekliyor, setBekliyor] = useState(false);
  const { islem } = useBildirim();
  return (
    <form className="grid gap-3.5" noValidate onSubmit={async (e) => { e.preventDefault(); setBekliyor(true); bitti(await islem(() => api.post('/api/destek', f))); setBekliyor(false); }}>
      {!eposta && <Alan etiket="Kullanıcının e-postası"><input type="email" className={GIRIS} value={f.eposta} onChange={(e) => setF({ ...f, eposta: e.target.value })} placeholder="ad.soyad@example.com" /></Alan>}
      <div className="grid grid-cols-2 gap-3">
        <Alan etiket="Kategori"><Secim deger={f.kategori} bos="Seçin" degistir={(v) => setF({ ...f, kategori: v })} secenekler={KATEGORI} /></Alan>
        <Alan etiket="Öncelik"><Secim deger={f.oncelik} bos={null} degistir={(v) => setF({ ...f, oncelik: v })} secenekler={[['normal', 'Normal'], ['yuksek', 'Yüksek'], ['dusuk', 'Düşük']]} /></Alan>
      </div>
      <Alan etiket="Konu"><input className={GIRIS} maxLength={150} value={f.konu} onChange={(e) => setF({ ...f, konu: e.target.value })} /></Alan>
      <FormAltligi vazgec={vazgec} gonder="Talebi oluştur" bekliyor={bekliyor} />
    </form>
  );
}
