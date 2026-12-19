// Kullanıcı detay paneli (sağdan açılır): abonelik, ödemeler, kullanım ve tüm işlemler.
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRightLeft, CreditCard, LifeBuoy, Play, Trash2, X, XCircle } from 'lucide-react';
import { api } from '../api';
import { DURUM_ADI, ayAdi, formatTurkishInt, tarih, tl } from '../bicim';
import { paketRengi } from '../paketler';
import { Alan, Dugme, Durum, FormAltligi, GIRIS, HataKutusu, PaketYazi, Pencere, Secim, Yukleniyor, useBildirim, useVeri } from '../ui';
import { OdemeFormu } from './Odemeler';
import { TalepFormu } from './Destek';

const MODEL_RENK: Record<string, string> = {
  'Solea Lite': '#A78BFA', 'Solea Classic': '#C4B5FD', 'Solea Pro': '#FB923C', 'Solea Coder': '#22D3EE',
  'Solea Vision': '#FB7185', 'Solea Ultra': '#FBBF24', 'Solea Voice': '#34D399',
};
const KART = 'rounded-2xl bg-white/[0.03] border border-white/[0.08] p-4';

export default function KullaniciDetay({ id, secenekler, kapat, veriDegisti }: { id: number; secenekler: any; kapat: () => void; veriDegisti: () => void }) {
  const [surum, setSurum] = useState(0);
  const { veri, hata } = useVeri<any>(`/api/kullanicilar/${id}`, { surum });
  const [pencere, setPencere] = useState<null | 'abone' | 'paket' | 'iptal' | 'arsiv' | 'talep' | 'odeme'>(null);
  const { islem, onayla } = useBildirim();
  const yenile = () => { setSurum((s) => s + 1); veriDegisti(); };
  useEffect(() => {
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && !pencere && kapat();
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, [kapat, pencere]);

  const u = veri?.kullanici;
  const aktif = veri?.abonelikler.find((a: any) => a.durum === 'aktif');
  const pencereKapat = () => setPencere(null);
  const basarili = (ok: boolean) => { if (ok) { pencereKapat(); yenile(); } };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <motion.div className="absolute inset-0 bg-[#05030c]/65 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={kapat} />
      <motion.aside role="dialog" aria-modal="true" aria-label="Kullanıcı ayrıntıları"
                    initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.22, ease: 'easeOut' }}
                    className="relative w-full max-w-[880px] h-full overflow-y-auto bg-[#0C091B] border-l border-white/[0.1] shadow-[-30px_0_80px_-20px_rgba(0,0,0,0.8)]">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 px-6 py-5 bg-[#0C091B]/95 backdrop-blur border-b border-white/[0.08]">
          {u ? (
            <div className="min-w-0">
              <p className="text-xs text-slate-400 font-mono-num">Kullanıcı #{u.kullanici_id}</p>
              <h2 className="font-display text-2xl font-bold text-white truncate">{u.ad} {u.soyad}</h2>
              <p className="text-sm text-slate-400 truncate">{u.eposta} · {u.sehir}, {u.ulke}</p>
            </div>
          ) : <div className="text-sm text-slate-400">Yükleniyor…</div>}
          <button type="button" onClick={kapat} aria-label="Kapat" className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="p-6 space-y-5">
          {hata ? <HataKutusu hata={hata} /> : !veri ? <Yukleniyor /> : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <section className={KART} style={aktif ? { backgroundImage: `radial-gradient(circle at 90% 10%, ${paketRengi(aktif.paket)}33, transparent 60%)` } : undefined}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-300">Güncel abonelik</h3>
                    {aktif && <Durum d="aktif" />}
                  </div>
                  {aktif ? (
                    <>
                      <p className="font-display text-3xl font-bold mt-2" style={{ color: paketRengi(aktif.paket) }}>{aktif.paket}</p>
                      <p className="text-xs text-slate-400 mt-1">{DURUM_ADI[aktif.odeme_periyodu]} ödeme · {tarih(aktif.baslangic_tarihi)} tarihinden beri · ödenen {tl(aktif.odenen)}</p>
                      <div className="flex flex-wrap gap-2 mt-4">
                        <Dugme kucuk onClick={() => setPencere('paket')}><ArrowRightLeft className="w-3.5 h-3.5" />Paketi değiştir</Dugme>
                        {aktif.paket !== 'Ücretsiz' && <Dugme kucuk onClick={() => setPencere('odeme')}><CreditCard className="w-3.5 h-3.5" />Ödeme kaydet</Dugme>}
                        {aktif.paket !== 'Ücretsiz' && <Dugme kucuk tur="tehlike" onClick={() => setPencere('iptal')}><XCircle className="w-3.5 h-3.5" />İptal et</Dugme>}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-slate-300 mt-3">Aktif aboneliği yok.</p>
                      {u.hesap_durumu === 'aktif'
                        ? <Dugme tur="ana" className="mt-4" onClick={() => setPencere('abone')}><Play className="w-3.5 h-3.5" />Abonelik başlat</Dugme>
                        : <p className="text-xs text-slate-500 mt-2">Abonelik başlatmak için önce hesabı aktifleştirin.</p>}
                    </>
                  )}
                </section>

                <section className={KART}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-300">Hesap</h3>
                    <Durum d={u.hesap_durumu} />
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs mt-3">
                    <dt className="text-slate-400">Kayıt</dt><dd className="text-slate-200">{tarih(u.kayit_tarihi)}</dd>
                    <dt className="text-slate-400">Öğrenci</dt><dd className="text-slate-200">{u.ogrenci_mi ? 'Evet' : 'Hayır'}</dd>
                    <dt className="text-slate-400">Kurum</dt><dd className="text-slate-200">{u.organizasyon ?? 'Bireysel'}</dd>
                    <dt className="text-slate-400">Kullanım</dt><dd className="text-slate-200 font-mono-num">{formatTurkishInt(veri.ozet.istek)} istek · {formatTurkishInt(veri.ozet.token)} token</dd>
                    <dt className="text-slate-400">Son kullanım</dt><dd className="text-slate-200">{tarih(veri.ozet.son)}</dd>
                  </dl>
                  <div className="flex items-end gap-2 mt-4">
                    <Alan etiket="Hesap durumu" className="flex-1">
                      <Secim deger={u.hesap_durumu} bos={null} secenekler={[['aktif', 'Aktif'], ['askida', 'Askıda'], ['kapali', 'Kapalı']]}
                             degistir={(v) => islem(() => api.post(`/api/kullanicilar/${id}/durum`, { hesap_durumu: v })).then((ok) => ok && yenile())} />
                    </Alan>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <Dugme kucuk onClick={() => setPencere('talep')}><LifeBuoy className="w-3.5 h-3.5" />Destek talebi aç</Dugme>
                    <Dugme kucuk onClick={() => setPencere('arsiv')}>Eski kullanımı sil</Dugme>
                    <Dugme kucuk tur="tehlike" onClick={async () => {
                      if (await onayla(`${u.ad} ${u.soyad} kalıcı olarak silinsin mi? Aboneliği olan kullanıcıyı veritabanı silmeye izin vermez.`, 'Kullanıcıyı sil')) {
                        if (await islem(() => api.del(`/api/kullanicilar/${id}`))) { veriDegisti(); kapat(); }
                      }
                    }}><Trash2 className="w-3.5 h-3.5" />Kullanıcıyı sil</Dugme>
                  </div>
                </section>
              </div>

              <KullanimGrafigi satirlar={veri.kullanim} />

              <section className={KART}>
                <h3 className="text-xs font-semibold text-slate-300 mb-3">Abonelik geçmişi</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-500"><tr><th className="py-2 pr-3 font-medium">No</th><th className="py-2 pr-3 font-medium">Paket</th><th className="py-2 pr-3 font-medium">Dönem</th><th className="py-2 pr-3 font-medium">İptal nedeni</th><th className="py-2 pr-3 font-medium text-right">Ödenen</th><th className="py-2 font-medium">Durum</th></tr></thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {veri.abonelikler.map((a: any) => (
                        <tr key={a.abonelik_id}>
                          <td className="py-2 pr-3 font-mono-num text-slate-400">{a.abonelik_id}</td>
                          <td className="py-2 pr-3"><PaketYazi ad={a.paket} /> <span className="text-slate-500">{DURUM_ADI[a.odeme_periyodu]}</span></td>
                          <td className="py-2 pr-3 text-slate-300 font-mono-num">{tarih(a.baslangic_tarihi)} – {a.bitis_tarihi ? tarih(a.bitis_tarihi) : 'devam ediyor'}</td>
                          <td className="py-2 pr-3 text-slate-300">{a.iptal_nedeni ?? '–'}{a.geri_bildirim && <span className="block text-slate-500">“{a.geri_bildirim}”</span>}</td>
                          <td className="py-2 pr-3 text-right font-mono-num text-slate-200">{tl(a.odenen)}</td>
                          <td className="py-2"><Durum d={a.durum} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {veri.degisiklikler.length > 0 && (
                  <p className="text-xs text-slate-400 mt-3">Paket değişiklikleri: {veri.degisiklikler.map((d: any) => `${tarih(d.degisiklik_tarihi)} ${d.eski} → ${d.yeni}`).join(' · ')}</p>
                )}
              </section>

              <section className={KART}>
                <h3 className="text-xs font-semibold text-slate-300 mb-3">Son ödemeler</h3>
                {veri.odemeler.length === 0 ? <p className="text-xs text-slate-500">Ödeme kaydı yok.</p> : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-slate-500"><tr><th className="py-2 pr-3 font-medium">Tarih</th><th className="py-2 pr-3 font-medium">Paket</th><th className="py-2 pr-3 font-medium">Dönem</th><th className="py-2 pr-3 font-medium">Yöntem</th><th className="py-2 pr-3 font-medium text-right">Tutar</th><th className="py-2 font-medium">Durum</th></tr></thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {veri.odemeler.map((o: any) => (
                          <tr key={o.odeme_id}>
                            <td className="py-2 pr-3 font-mono-num text-slate-300">{tarih(o.odeme_tarihi)}</td>
                            <td className="py-2 pr-3"><PaketYazi ad={o.paket} /></td>
                            <td className="py-2 pr-3 font-mono-num text-slate-400">{tarih(o.donem_baslangic)} – {tarih(o.donem_bitis)}</td>
                            <td className="py-2 pr-3 text-slate-300">{o.yontem}</td>
                            <td className="py-2 pr-3 text-right font-mono-num text-slate-100">{tl(o.tutar)}</td>
                            <td className="py-2"><Durum d={o.durum} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className={KART}>
                <h3 className="text-xs font-semibold text-slate-300 mb-3">Destek talepleri</h3>
                {veri.talepler.length === 0 ? <p className="text-xs text-slate-500">Destek talebi yok.</p> : (
                  <ul className="divide-y divide-white/[0.06] text-xs">
                    {veri.talepler.map((t: any) => (
                      <li key={t.talep_id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-slate-200">{t.konu} <span className="text-slate-500">· {DURUM_ADI[t.kategori]} · {tarih(t.olusturma_tarihi, true)}</span></span>
                        <Durum d={t.durum} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </motion.aside>

      {u && (
        <>
          <Pencere acik={pencere === 'abone'} kapat={pencereKapat} baslik="Abonelik başlat" aciklama={`${u.ad} ${u.soyad} için. Bir kullanıcının aynı anda yalnızca bir aktif aboneliği olabilir.`}>
            <AboneligiBaslat kullaniciId={id} secenekler={secenekler} vazgec={pencereKapat} bitti={basarili} />
          </Pencere>
          {aktif && (
            <>
              <Pencere acik={pencere === 'paket'} kapat={pencereKapat} baslik="Paketi değiştir" aciklama={`Şu an ${aktif.paket}. Değişiklik bugünün tarihiyle geçmişe kaydedilir.`}>
                <PaketDegistir abonelik={aktif} secenekler={secenekler} vazgec={pencereKapat} bitti={basarili} />
              </Pencere>
              <Pencere acik={pencere === 'iptal'} kapat={pencereKapat} baslik="Aboneliği iptal et" aciklama={`${aktif.paket} aboneliği bugün sona erer ve otomatik yenileme kapanır.`}>
                <IptalFormu abonelikId={aktif.abonelik_id} secenekler={secenekler} vazgec={pencereKapat} bitti={basarili} />
              </Pencere>
              <Pencere acik={pencere === 'odeme'} kapat={pencereKapat} baslik="Ödeme kaydet" aciklama="Aynı abonelik dönemi için ikinci bir başarılı ödeme kaydedilemez.">
                <OdemeFormu secenekler={secenekler} abonelikId={aktif.abonelik_id} vazgec={pencereKapat} bitti={basarili} />
              </Pencere>
            </>
          )}
          <Pencere acik={pencere === 'arsiv'} kapat={pencereKapat} baslik="Eski kullanım kayıtlarını sil" aciklama="Seçilen tarihten önceki günlük kullanım kayıtları kalıcı olarak silinir.">
            <ArsivFormu kullaniciId={id} vazgec={pencereKapat} bitti={basarili} />
          </Pencere>
          <Pencere acik={pencere === 'talep'} kapat={pencereKapat} baslik="Destek talebi aç">
            <TalepFormu eposta={u.eposta} vazgec={pencereKapat} bitti={basarili} />
          </Pencere>
        </>
      )}
    </div>
  );
}

function KullanimGrafigi({ satirlar }: { satirlar: { ay: string; model: string; token: number }[] }) {
  const aylar = [...new Set(satirlar.map((s) => s.ay))].slice(-12);
  const modeller = [...new Set(satirlar.map((s) => s.model))];
  const toplam = (ay: string) => satirlar.filter((s) => s.ay === ay).reduce((t, s) => t + s.token, 0);
  const max = Math.max(1, ...aylar.map(toplam));
  return (
    <section className={KART}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h3 className="text-xs font-semibold text-slate-300">Aylık token kullanımı</h3>
        <div className="flex flex-wrap gap-3 text-[11px]">
          {modeller.map((m) => <span key={m} className="inline-flex items-center gap-1.5 text-slate-400"><span className="w-2 h-2 rounded-full" style={{ background: MODEL_RENK[m] }} />{m.replace('Solea ', '')}</span>)}
        </div>
      </div>
      {aylar.length === 0 ? <p className="text-xs text-slate-500">Bu kullanıcı uygulamayı hiç kullanmamış.</p> : (
        <div className="flex items-end gap-2 h-[140px]">
          {aylar.map((ay) => (
            <div key={ay} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end" title={`${ayAdi(ay, true)}: ${formatTurkishInt(toplam(ay))} token`}>
              <div className="w-full max-w-[34px] rounded-t-lg overflow-hidden flex flex-col-reverse" style={{ height: `${Math.max(2, (100 * toplam(ay)) / max)}%` }}>
                {modeller.map((m) => {
                  const t = satirlar.find((s) => s.ay === ay && s.model === m)?.token ?? 0;
                  return t ? <div key={m} style={{ height: `${(100 * t) / toplam(ay)}%`, background: MODEL_RENK[m] }} /> : null;
                })}
              </div>
              <span className="text-[10px] text-slate-500">{ayAdi(ay)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function AboneligiBaslat({ kullaniciId, secenekler, vazgec, bitti }: any) {
  const [f, setF] = useState({ paket_id: '', odeme_periyodu: 'aylik', baslangic_tarihi: new Date().toISOString().slice(0, 10) });
  const [bekliyor, setBekliyor] = useState(false);
  const { islem } = useBildirim();
  return (
    <form className="grid gap-3.5" noValidate onSubmit={async (e) => { e.preventDefault(); setBekliyor(true); bitti(await islem(() => api.post('/api/abonelikler', { ...f, kullanici_id: kullaniciId }))); setBekliyor(false); }}>
      <div className="grid grid-cols-2 gap-3">
        <Alan etiket="Paket"><Secim deger={f.paket_id} bos="Seçin" degistir={(v) => setF({ ...f, paket_id: v })} secenekler={secenekler.paketler.filter((p: any) => p.satista_mi).map((p: any) => [p.paket_id, p.ad])} /></Alan>
        <Alan etiket="Ödeme"><Secim deger={f.odeme_periyodu} bos={null} degistir={(v) => setF({ ...f, odeme_periyodu: v })} secenekler={[['aylik', 'Aylık'], ['yillik', 'Yıllık']]} /></Alan>
      </div>
      <Alan etiket="Başlangıç"><input type="date" className={GIRIS} value={f.baslangic_tarihi} onChange={(e) => setF({ ...f, baslangic_tarihi: e.target.value })} /></Alan>
      <FormAltligi vazgec={vazgec} gonder="Aboneliği başlat" bekliyor={bekliyor} />
    </form>
  );
}

function PaketDegistir({ abonelik, secenekler, vazgec, bitti }: any) {
  const [yeni, setYeni] = useState('');
  const [bekliyor, setBekliyor] = useState(false);
  const { islem } = useBildirim();
  return (
    <form className="grid gap-3.5" noValidate onSubmit={async (e) => { e.preventDefault(); setBekliyor(true); bitti(await islem(() => api.post(`/api/abonelikler/${abonelik.abonelik_id}/paket`, { yeni_paket_id: yeni }))); setBekliyor(false); }}>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {secenekler.paketler.filter((p: any) => p.satista_mi).map((p: any) => {
          const mevcut = p.paket_id === abonelik.paket_id, secili = String(p.paket_id) === yeni;
          return (
            <button key={p.paket_id} type="button" disabled={mevcut} onClick={() => setYeni(String(p.paket_id))}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed ${secili ? 'border-white/40 bg-white/[0.09]' : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'}`}
                    style={secili ? { boxShadow: `0 0 20px -6px ${paketRengi(p.ad)}` } : undefined}>
              <span className="block text-xs font-semibold" style={{ color: paketRengi(p.ad) }}>{p.ad}</span>
              <span className="block text-[11px] text-slate-400 font-mono-num mt-0.5">{tl(p.aylik_ucret, false)}/ay{mevcut && ' · mevcut'}</span>
            </button>
          );
        })}
      </div>
      <FormAltligi vazgec={vazgec} gonder="Paketi değiştir" bekliyor={bekliyor} />
    </form>
  );
}

function IptalFormu({ abonelikId, secenekler, vazgec, bitti }: any) {
  const [f, setF] = useState({ neden_id: '', geri_bildirim: '' });
  const [bekliyor, setBekliyor] = useState(false);
  const { islem } = useBildirim();
  return (
    <form className="grid gap-3.5" noValidate onSubmit={async (e) => { e.preventDefault(); setBekliyor(true); bitti(await islem(() => api.post(`/api/abonelikler/${abonelikId}/iptal`, f))); setBekliyor(false); }}>
      <Alan etiket="İptal nedeni"><Secim deger={f.neden_id} bos="Seçin" degistir={(v) => setF({ ...f, neden_id: v })} secenekler={secenekler.nedenler.map((n: any) => [n.neden_id, n.ad])} /></Alan>
      <Alan etiket="Kullanıcının yorumu (isteğe bağlı)"><textarea rows={2} className={GIRIS} value={f.geri_bildirim} onChange={(e) => setF({ ...f, geri_bildirim: e.target.value })} /></Alan>
      <FormAltligi vazgec={vazgec} gonder="Aboneliği iptal et" bekliyor={bekliyor} tehlike />
    </form>
  );
}

function ArsivFormu({ kullaniciId, vazgec, bitti }: any) {
  const [t, setT] = useState('');
  const [bekliyor, setBekliyor] = useState(false);
  const { islem } = useBildirim();
  return (
    <form className="grid gap-3.5" noValidate onSubmit={async (e) => { e.preventDefault(); setBekliyor(true); bitti(await islem(() => api.post(`/api/kullanicilar/${kullaniciId}/kullanim-arsivle`, { tarih: t }))); setBekliyor(false); }}>
      <Alan etiket="Bu tarihten öncekiler"><input type="date" className={GIRIS} value={t} onChange={(e) => setT(e.target.value)} /></Alan>
      <FormAltligi vazgec={vazgec} gonder="Kayıtları sil" bekliyor={bekliyor} tehlike />
    </form>
  );
}
