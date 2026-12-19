// Kullanıcılar: arama, filtreleme, sayfalama, yeni kullanıcı ekleme. Satıra tıklayınca detay paneli açılır.
import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { api } from '../api';
import { DURUM_ADI, gorece, tl } from '../bicim';
import { paketRengi } from '../paketler';
import { Alan, Bos, Dugme, FormAltligi, GIRIS, HataKutusu, PANEL, PaketCipleri, PaketYazi, Pencere, Sayfalama, Secim, TD, TH, Yukleniyor, useBildirim, useVeri } from '../ui';
import type { GorunumProps } from './ortak';

export default function Kullanicilar({ secenekler, kullaniciAc, veriDegisti, surum, paket, paketSec }: GorunumProps) {
  const [q, setQ] = useState('');
  const [arama, setArama] = useState('');
  const [ulke, setUlke] = useState('');
  const [durum, setDurum] = useState('');
  const [ogrenci, setOgrenci] = useState('');
  const [sayfa, setSayfa] = useState(1);
  const [ekle, setEkle] = useState(false);
  const { veri, hata, yukleniyor, yenile } = useVeri('/api/kullanicilar', { q: arama, paket, ulke, durum, ogrenci, sayfa, surum });
  const veriSonu = secenekler.veri_araligi?.son;
  const sifirla = () => { setQ(''); setArama(''); setUlke(''); setDurum(''); setOgrenci(''); paketSec(null); setSayfa(1); };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Kullanıcılar</h1>
          <p className="text-sm text-slate-400 mt-1">Kayıtlı hesaplar, güncel paketleri, son kullanım ve bu ayki kota kullanımı. Ayrıntı için bir satıra tıklayın.</p>
        </div>
        <Dugme tur="ana" onClick={() => setEkle(true)}><Plus className="w-4 h-4" />Kullanıcı ekle</Dugme>
      </div>

      <div className={`${PANEL} p-3.5 space-y-3`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form className="relative flex-1 min-w-[220px] max-w-md" onSubmit={(e) => { e.preventDefault(); setArama(q); setSayfa(1); }}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="İsim veya e-posta ara, Enter'a basın…"
                   className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60" />
          </form>
          <PaketCipleri paketler={secenekler.paketler} secili={paket} sec={(p) => { paketSec(p); setSayfa(1); }} />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Alan etiket="Ülke"><Secim deger={ulke} degistir={(v) => { setUlke(v); setSayfa(1); }} secenekler={secenekler.ulkeler.map((u: any) => [u.ulke_id, u.ad])} /></Alan>
          <Alan etiket="Hesap durumu"><Secim deger={durum} degistir={(v) => { setDurum(v); setSayfa(1); }} secenekler={[['aktif', 'Aktif'], ['askida', 'Askıda'], ['kapali', 'Kapalı']]} /></Alan>
          <Alan etiket="Öğrenci"><Secim deger={ogrenci} degistir={(v) => { setOgrenci(v); setSayfa(1); }} secenekler={[['evet', 'Evet'], ['hayir', 'Hayır']]} /></Alan>
          <Dugme tur="metin" onClick={sifirla}>Filtreleri sıfırla</Dugme>
        </div>
      </div>

      {hata ? <HataKutusu hata={hata} tekrar={yenile} /> : (
        <div className={`${PANEL} overflow-hidden ${yukleniyor && veri ? 'opacity-60' : ''}`}>
          {!veri ? <Yukleniyor /> : veri.satirlar.length === 0 ? (
            <Bos baslik="Eşleşen kullanıcı bulunamadı." aciklama="Arama metnini kısaltın ya da filtreleri sıfırlayın.">
              <Dugme tur="ana" onClick={sifirla}>Filtreleri sıfırla</Dugme>
            </Bos>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11.5px] text-slate-400">
                    <th className={TH}>Kullanıcı</th><th className={TH}>Paket</th><th className={TH}>Ülke</th>
                    <th className={TH}>Durum</th><th className={TH}>Bu ayki kota</th><th className={`${TH} text-right`}>Aylık tutar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {veri.satirlar.map((r: any) => (
                    <tr key={r.kullanici_id} onClick={() => kullaniciAc(r.kullanici_id)} className="hover:bg-white/[0.035] transition-colors h-[52px] cursor-pointer">
                      <td className={TD}>
                        <div className="font-medium text-slate-100">{r.ad} {r.soyad}</div>
                        <div className="text-xs text-slate-400">{r.eposta} · <span className="font-mono-num">#{r.kullanici_id}</span>{r.ogrenci_mi && ' · öğrenci'}{r.organizasyon && ` · ${r.organizasyon}`}</div>
                      </td>
                      <td className={TD}><PaketYazi ad={r.paket} /></td>
                      <td className={`${TD} text-xs text-slate-300`}><span className="font-mono-num">{r.iso_kod}</span> <span className="text-slate-500">{r.sehir}</span></td>
                      <td className={`${TD} text-xs`}>
                        <span className={r.hesap_durumu === 'aktif' ? 'text-emerald-300' : r.hesap_durumu === 'askida' ? 'text-amber-300' : 'text-slate-400'}>
                          {DURUM_ADI[r.hesap_durumu]} · <span className="text-slate-400">{gorece(r.son_kullanim, veriSonu)}</span>
                        </span>
                      </td>
                      <td className={TD}>
                        {r.kota_yuzde === null || r.kota_yuzde === undefined ? <span className="text-xs text-slate-500">–</span> : (
                          <div className="flex items-center gap-2.5 max-w-[150px]">
                            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.kota_yuzde)}%`, backgroundColor: paketRengi(r.paket) }} />
                            </div>
                            <span className="text-xs font-mono-num text-slate-300">%{Math.round(r.kota_yuzde)}</span>
                          </div>
                        )}
                      </td>
                      <td className={`${TD} text-right font-mono-num font-semibold text-slate-100`}>
                        {r.paket ? (r.aylik_tutar > 0 ? tl(r.aylik_tutar) : 'Ücretsiz') : '–'}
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

      <KullaniciEkle acik={ekle} kapat={() => setEkle(false)} secenekler={secenekler} eklendi={(id) => { veriDegisti(); kullaniciAc(id); }} />
    </div>
  );
}

function KullaniciEkle({ acik, kapat, secenekler, eklendi }: { acik: boolean; kapat: () => void; secenekler: any; eklendi: (id: number) => void }) {
  const bos = { ad: '', soyad: '', eposta: '', sehir_id: '', organizasyon_id: '', ogrenci_mi: false };
  const [f, setF] = useState(bos);
  const [bekliyor, setBekliyor] = useState(false);
  const { bildir } = useBildirim();
  const gonder = async (e: React.FormEvent) => {
    e.preventDefault();
    setBekliyor(true);
    try {
      const s = await api.post('/api/kullanicilar', f);
      bildir(s.mesaj);
      setF(bos);
      kapat();
      eklendi(s.kullanici_id);
    } catch (err: any) {
      bildir(err.message, true); // form kapanmaz, yazılanlar korunur
    } finally {
      setBekliyor(false);
    }
  };
  return (
    <Pencere acik={acik} kapat={kapat} baslik="Kullanıcı ekle" aciklama="Kayıt tarihi bugün olarak atanır. Ardından kullanıcının sayfasından abonelik başlatabilirsiniz.">
      <form className="grid gap-3.5" onSubmit={gonder} noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Alan etiket="Ad"><input className={GIRIS} value={f.ad} onChange={(e) => setF({ ...f, ad: e.target.value })} maxLength={60} /></Alan>
          <Alan etiket="Soyad"><input className={GIRIS} value={f.soyad} onChange={(e) => setF({ ...f, soyad: e.target.value })} maxLength={60} /></Alan>
        </div>
        <Alan etiket="E-posta"><input type="email" className={GIRIS} value={f.eposta} onChange={(e) => setF({ ...f, eposta: e.target.value })} placeholder="ad.soyad@ornek.com" /></Alan>
        <div className="grid grid-cols-2 gap-3">
          <Alan etiket="Şehir">
            <Secim deger={f.sehir_id} degistir={(v) => setF({ ...f, sehir_id: v })} bos="Seçin" secenekler={secenekler.sehirler.map((s: any) => [s.sehir_id, `${s.ad} (${s.ulke})`])} />
          </Alan>
          <Alan etiket="Kurum (isteğe bağlı)">
            <Secim deger={f.organizasyon_id} degistir={(v) => setF({ ...f, organizasyon_id: v })} bos="Bireysel" secenekler={secenekler.organizasyonlar.map((o: any) => [o.organizasyon_id, o.ad])} />
          </Alan>
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-200">
          <input type="checkbox" className="accent-amber-400 w-4 h-4" checked={f.ogrenci_mi} onChange={(e) => setF({ ...f, ogrenci_mi: e.target.checked })} />
          Öğrenci (Plus ve Pro'da %40 indirim)
        </label>
        <FormAltligi vazgec={kapat} gonder="Kullanıcıyı ekle" bekliyor={bekliyor} />
      </form>
    </Pencere>
  );
}
