// Abonelikler: tüm abonelikler, durum / ödeme periyodu / tarih filtreleri. Satır kullanıcının detayını açar.
import { useState } from 'react';
import { Search } from 'lucide-react';
import { DURUM_ADI, tarih, tl } from '../bicim';
import { Alan, Bos, Dugme, Durum, GIRIS, HataKutusu, PANEL, PaketCipleri, PaketYazi, Sayfalama, Secim, TD, TH, Yukleniyor, useVeri } from '../ui';
import type { GorunumProps } from './ortak';

export default function Abonelikler({ secenekler, kullaniciAc, surum, paket, paketSec }: GorunumProps) {
  const [q, setQ] = useState('');
  const [arama, setArama] = useState('');
  const [durum, setDurum] = useState('');
  const [periyot, setPeriyot] = useState('');
  const [bas, setBas] = useState('');
  const [bit, setBit] = useState('');
  const [sayfa, setSayfa] = useState(1);
  const { veri, hata, yukleniyor, yenile } = useVeri('/api/abonelikler', { q: arama, paket, durum, periyot, bas, bit, sayfa, surum });
  const sifirla = () => { setQ(''); setArama(''); setDurum(''); setPeriyot(''); setBas(''); setBit(''); paketSec(null); setSayfa(1); };
  const s1 = <T,>(f: (v: T) => void) => (v: T) => { f(v); setSayfa(1); };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Abonelikler</h1>
        <p className="text-sm text-slate-400 mt-1">Aktif, iptal edilmiş ve sona ermiş tüm abonelikler. Paket değiştirme ve iptal, satıra tıklayınca açılan kullanıcı panelinden yapılır.</p>
      </div>

      <div className={`${PANEL} p-3.5 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form className="relative flex-1 min-w-[220px] max-w-md" onSubmit={(e) => { e.preventDefault(); setArama(q); setSayfa(1); }}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kullanıcı adı veya e-posta…"
                   className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60" />
          </form>
          <PaketCipleri paketler={secenekler.paketler} secili={paket} sec={s1(paketSec)} />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Alan etiket="Durum"><Secim deger={durum} degistir={s1(setDurum)} secenekler={[['aktif', 'Aktif'], ['iptal', 'İptal'], ['sona_erdi', 'Sona erdi']]} /></Alan>
          <Alan etiket="Ödeme"><Secim deger={periyot} degistir={s1(setPeriyot)} secenekler={[['aylik', 'Aylık'], ['yillik', 'Yıllık']]} /></Alan>
          <Alan etiket="Başlangıç (en erken)"><input type="date" className={GIRIS} value={bas} onChange={(e) => s1(setBas)(e.target.value)} /></Alan>
          <Alan etiket="Başlangıç (en geç)"><input type="date" className={GIRIS} value={bit} onChange={(e) => s1(setBit)(e.target.value)} /></Alan>
          <Dugme tur="metin" onClick={sifirla}>Filtreleri sıfırla</Dugme>
        </div>
      </div>

      {hata ? <HataKutusu hata={hata} tekrar={yenile} /> : (
        <div className={`${PANEL} overflow-hidden ${yukleniyor && veri ? 'opacity-60' : ''}`}>
          {!veri ? <Yukleniyor /> : veri.satirlar.length === 0 ? (
            <Bos baslik="Bu filtrelerle abonelik bulunamadı." aciklama="Tarih aralığını genişletin ya da filtreleri sıfırlayın."><Dugme tur="ana" onClick={sifirla}>Filtreleri sıfırla</Dugme></Bos>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead><tr className="border-b border-white/[0.08] text-[11.5px] text-slate-400">
                  <th className={TH}>No</th><th className={TH}>Kullanıcı</th><th className={TH}>Paket</th><th className={TH}>Başlangıç</th>
                  <th className={TH}>Bitiş</th><th className={`${TH} text-right`}>Ödenen</th><th className={TH}>Durum</th>
                </tr></thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {veri.satirlar.map((a: any) => (
                    <tr key={a.abonelik_id} onClick={() => kullaniciAc(a.kullanici_id)} className="hover:bg-white/[0.035] transition-colors cursor-pointer">
                      <td className={`${TD} font-mono-num text-xs text-slate-400`}>{a.abonelik_id}</td>
                      <td className={TD}><div className="font-medium text-slate-100">{a.kullanici}</div><div className="text-xs text-slate-400">{a.eposta} · {a.iso_kod}</div></td>
                      <td className={TD}><PaketYazi ad={a.paket} /><div className="text-[11px] text-slate-500">{DURUM_ADI[a.odeme_periyodu]}{a.otomatik_yenileme ? ' · otomatik yenileme' : ''}</div></td>
                      <td className={`${TD} text-xs font-mono-num text-slate-300`}>{tarih(a.baslangic_tarihi)}</td>
                      <td className={`${TD} text-xs font-mono-num text-slate-300`}>{tarih(a.bitis_tarihi)}</td>
                      <td className={`${TD} text-right font-mono-num font-semibold text-slate-100`}>{tl(a.odenen)}</td>
                      <td className={TD}><Durum d={a.durum} ek={a.iptal_nedeni} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {veri && veri.toplam > 0 && <Sayfalama sayfa={veri.sayfa} son={veri.son} toplam={veri.toplam} degistir={setSayfa} />}
    </div>
  );
}
