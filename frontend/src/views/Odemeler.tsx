// Ödemeler: filtreleme (durum, yöntem, paket, tarih, tutar), ödeme kaydetme, başarısız ödemeyi silme.
import { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api';
import { tarih, tl } from '../bicim';
import { Alan, Bos, Dugme, Durum, FormAltligi, GIRIS, HataKutusu, PANEL, PaketCipleri, PaketYazi, Pencere, Sayfalama, Secim, TD, TH, Yukleniyor, useBildirim, useVeri } from '../ui';
import type { GorunumProps } from './ortak';

export default function Odemeler({ secenekler, kullaniciAc, surum, veriDegisti, paket, paketSec }: GorunumProps) {
  const [f, setF] = useState({ q: '', durum: '', yontem: '', bas: '', bit: '', min: '', max: '' });
  const [uygulanan, setUygulanan] = useState(f);
  const [sayfa, setSayfa] = useState(1);
  const [ekle, setEkle] = useState(false);
  const { veri, hata, yukleniyor, yenile } = useVeri<any>('/api/odemeler', { ...uygulanan, paket, sayfa, surum });
  const { islem, onayla } = useBildirim();
  const uygula = (yeni = f) => { setUygulanan(yeni); setSayfa(1); };
  const sifirla = () => { const b = { q: '', durum: '', yontem: '', bas: '', bit: '', min: '', max: '' }; setF(b); uygula(b); paketSec(null); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Ödemeler ve tahsilatlar</h1>
          <p className="text-sm text-slate-400 mt-1">Abonelik dönemleri için alınan, başarısız olan ve iade edilen ödemeler.</p>
        </div>
        <Dugme tur="ana" onClick={() => setEkle(true)}><Plus className="w-4 h-4" />Ödeme kaydet</Dugme>
      </div>

      <form className={`${PANEL} p-3.5 space-y-3`} onSubmit={(e) => { e.preventDefault(); uygula(); }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="search" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Kullanıcı adı veya e-posta…"
                   className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60" />
          </div>
          <PaketCipleri paketler={secenekler.paketler.filter((p: any) => p.aylik_ucret > 0)} secili={paket} sec={(p) => { paketSec(p); setSayfa(1); }} />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Alan etiket="Durum"><Secim deger={f.durum} degistir={(v) => { const y = { ...f, durum: v }; setF(y); uygula(y); }} secenekler={[['basarili', 'Başarılı'], ['basarisiz', 'Başarısız'], ['iade', 'İade']]} /></Alan>
          <Alan etiket="Yöntem"><Secim deger={f.yontem} degistir={(v) => { const y = { ...f, yontem: v }; setF(y); uygula(y); }} secenekler={secenekler.yontemler.map((y: any) => [y.yontem_id, y.ad])} /></Alan>
          <Alan etiket="Tarihten"><input type="date" className={GIRIS} value={f.bas} onChange={(e) => setF({ ...f, bas: e.target.value })} /></Alan>
          <Alan etiket="Tarihe"><input type="date" className={GIRIS} value={f.bit} onChange={(e) => setF({ ...f, bit: e.target.value })} /></Alan>
          <Alan etiket="En az ₺"><input type="number" step="0.01" className={`${GIRIS} w-28`} value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} /></Alan>
          <Alan etiket="En çok ₺"><input type="number" step="0.01" className={`${GIRIS} w-28`} value={f.max} onChange={(e) => setF({ ...f, max: e.target.value })} /></Alan>
          <Dugme tur="ana" type="submit">Filtrele</Dugme>
          <Dugme tur="metin" onClick={sifirla}>Sıfırla</Dugme>
        </div>
      </form>

      {veri && veri.toplam > 0 && (
        <p className="text-xs text-slate-400">Filtreye uyan başarılı ödemelerin toplamı: <span className="font-mono-num font-semibold text-emerald-300">{tl(veri.toplam_tutar)}</span></p>
      )}

      {hata ? <HataKutusu hata={hata} tekrar={yenile} /> : (
        <div className={`${PANEL} overflow-hidden ${yukleniyor && veri ? 'opacity-60' : ''}`}>
          {!veri ? <Yukleniyor /> : veri.satirlar.length === 0 ? (
            <Bos baslik="Bu filtrelerle ödeme bulunamadı." aciklama="Tutar ya da tarih aralığını genişletin."><Dugme tur="ana" onClick={sifirla}>Filtreleri sıfırla</Dugme></Bos>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead><tr className="border-b border-white/[0.08] text-[11.5px] text-slate-400">
                  <th className={TH}>Tarih</th><th className={TH}>Kullanıcı</th><th className={TH}>Paket</th><th className={TH}>Dönem</th>
                  <th className={TH}>Yöntem</th><th className={`${TH} text-right`}>Tutar</th><th className={TH}>Durum</th><th className={TH}></th>
                </tr></thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {veri.satirlar.map((o: any) => (
                    <tr key={o.odeme_id} className="hover:bg-white/[0.035] transition-colors">
                      <td className={`${TD} text-xs font-mono-num text-slate-300`}>{tarih(o.odeme_tarihi)}<div className="text-slate-500">#{o.odeme_id}</div></td>
                      <td className={TD}>
                        <button type="button" onClick={() => kullaniciAc(o.kullanici_id)} className="font-medium text-slate-100 hover:text-amber-300 cursor-pointer text-left">{o.kullanici}</button>
                        <div className="text-xs text-slate-400">Abonelik {o.abonelik_id} · {o.iso_kod}</div>
                      </td>
                      <td className={TD}><PaketYazi ad={o.paket} /></td>
                      <td className={`${TD} text-xs font-mono-num text-slate-400`}>{tarih(o.donem_baslangic)} – {tarih(o.donem_bitis)}</td>
                      <td className={`${TD} text-xs text-slate-300`}>{o.yontem}</td>
                      <td className={`${TD} text-right font-mono-num font-semibold text-slate-100`}>{tl(o.tutar)}</td>
                      <td className={TD}><Durum d={o.durum} /></td>
                      <td className={`${TD} text-right`}>
                        {o.durum === 'basarisiz' && (
                          <Dugme kucuk tur="tehlike" aria-label="Başarısız ödemeyi sil" onClick={async () => {
                            if (await onayla(`${o.odeme_id} numaralı başarısız ödeme kaydı silinsin mi?`)) {
                              if (await islem(() => api.del(`/api/odemeler/${o.odeme_id}`))) { yenile(); veriDegisti(); }
                            }
                          }}><Trash2 className="w-3.5 h-3.5" /></Dugme>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      {veri && veri.toplam > 0 && <Sayfalama sayfa={veri.sayfa} son={veri.son} toplam={veri.toplam} degistir={setSayfa} />}

      <Pencere acik={ekle} kapat={() => setEkle(false)} baslik="Ödeme kaydet" aciklama="Aynı abonelik dönemi için ikinci bir başarılı ödeme kaydedilemez." genis>
        <OdemeFormu secenekler={secenekler} vazgec={() => setEkle(false)} bitti={(ok: boolean) => { if (ok) { setEkle(false); yenile(); veriDegisti(); } }} />
      </Pencere>
    </div>
  );
}

export function OdemeFormu({ secenekler, abonelikId, vazgec, bitti }: { secenekler: any; abonelikId?: number; vazgec: () => void; bitti: (ok: boolean) => void }) {
  const bugun = new Date().toISOString().slice(0, 10);
  const ay = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [f, setF] = useState({ abonelik_id: abonelikId ? String(abonelikId) : '', yontem_id: '1', tutar: '', odeme_tarihi: bugun, donem_baslangic: bugun, donem_bitis: ay, durum: 'basarili' });
  const [bekliyor, setBekliyor] = useState(false);
  const { islem } = useBildirim();
  return (
    <form className="grid gap-3.5" noValidate onSubmit={async (e) => { e.preventDefault(); setBekliyor(true); bitti(await islem(() => api.post('/api/odemeler', f))); setBekliyor(false); }}>
      <div className="grid grid-cols-2 gap-3">
        <Alan etiket="Abonelik no"><input type="number" min={1} className={GIRIS} value={f.abonelik_id} readOnly={!!abonelikId} onChange={(e) => setF({ ...f, abonelik_id: e.target.value })} /></Alan>
        <Alan etiket="Yöntem"><Secim deger={f.yontem_id} bos={null} degistir={(v) => setF({ ...f, yontem_id: v })} secenekler={secenekler.yontemler.map((y: any) => [y.yontem_id, y.ad])} /></Alan>
        <Alan etiket="Tutar (₺)"><input type="number" step="0.01" className={GIRIS} value={f.tutar} onChange={(e) => setF({ ...f, tutar: e.target.value })} /></Alan>
        <Alan etiket="Ödeme tarihi"><input type="date" className={GIRIS} value={f.odeme_tarihi} onChange={(e) => setF({ ...f, odeme_tarihi: e.target.value })} /></Alan>
        <Alan etiket="Dönem başlangıcı"><input type="date" className={GIRIS} value={f.donem_baslangic} onChange={(e) => setF({ ...f, donem_baslangic: e.target.value })} /></Alan>
        <Alan etiket="Dönem bitişi"><input type="date" className={GIRIS} value={f.donem_bitis} onChange={(e) => setF({ ...f, donem_bitis: e.target.value })} /></Alan>
      </div>
      <Alan etiket="Durum"><Secim deger={f.durum} bos={null} degistir={(v) => setF({ ...f, durum: v })} secenekler={[['basarili', 'Başarılı'], ['basarisiz', 'Başarısız'], ['iade', 'İade']]} /></Alan>
      <FormAltligi vazgec={vazgec} gonder="Ödemeyi kaydet" bekliyor={bekliyor} />
    </form>
  );
}
