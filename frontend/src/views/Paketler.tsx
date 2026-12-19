// Paketler: tasarımdaki paket kartları (veritabanından), özellik ekleme/kaldırma, fiyat güncelleme, modeller.
import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { api } from '../api';
import { formatTurkishInt, tarih, tl, tlKisa, yuzde } from '../bicim';
import { PAKET_GORUNUM, paketRengi } from '../paketler';
import { Alan, Dugme, FormAltligi, GIRIS, HataKutusu, PANEL, Pencere, Secim, TD, TH, Yukleniyor, useBildirim, useVeri } from '../ui';
import type { GorunumProps } from './ortak';

export default function Paketler({ secenekler, surum, veriDegisti, yorungedeGoster }: GorunumProps & { yorungedeGoster: (p: number) => void }) {
  const [s, setS] = useState(0);
  const bit = secenekler.veri_araligi?.son;
  const { veri, hata, yenile } = useVeri<any>('/api/paketler', { surum, s });
  const saglik = useVeri<any>('/api/dashboard', { bas: '2025-01-01', bit, s });
  const [fiyat, setFiyat] = useState<any>(null);
  const { islem, onayla } = useBildirim();
  const tazele = () => { setS((x) => x + 1); veriDegisti(); };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Paketler</h1>
        <p className="text-sm text-slate-400 mt-1">Yörüngelere göre abonelik katmanları, birim gelir, son 90 günlük tutundurma, özellikler ve erişilen modeller.</p>
      </div>

      {hata ? <HataKutusu hata={hata} tekrar={yenile} /> : !veri ? <Yukleniyor /> : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {veri.paketler.map((p: any) => {
              const g = PAKET_GORUNUM[p.ad] ?? PAKET_GORUNUM['Başlangıç'];
              const ozet = saglik.veri?.paketler.find((x: any) => x.paket_id === p.paket_id);
              return (
                <div key={p.paket_id} className={`${PANEL} p-5 flex flex-col justify-between gap-4 ${p.satista_mi ? '' : 'opacity-75'}`}
                     style={{ backgroundImage: `radial-gradient(circle at 90% 10%, ${g.glowColor.replace(/0\.\d+\)$/, '0.18)')}, transparent 60%)` }}>
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-xl font-bold text-white">{p.ad}</h2>
                      <span className="flex items-center gap-2 text-[11px] text-slate-400">{!p.satista_mi && 'Satıştan kalktı'}<span className="w-3 h-3 rounded-full" style={{ backgroundColor: g.color }} /></span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{p.aciklama}</p>
                    <div className="mt-4">
                      <span className="font-display font-mono-num text-3xl font-bold" style={{ color: g.color }}>{tl(p.aylik_ucret, false)}</span>
                      <span className="text-xs text-slate-400 ml-1">/ ay{p.ad === 'Ekip' && ', kişi başı'}</span>
                      <p className="text-[11.5px] text-slate-500 mt-1 font-mono-num">Yıllık {tl(p.yillik_ucret, false)} · ayda {formatTurkishInt(p.aylik_token_kotasi)} token · {p.gunluk_mesaj_limiti ? `günde ${p.gunluk_mesaj_limiti} mesaj` : 'sınırsız mesaj'}</p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] space-y-2 text-xs">
                    <div className="flex justify-between"><span className="text-slate-400">Aktif abone</span><span className="font-mono-num font-semibold text-white">{formatTurkishInt(p.aktif_abone)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Aylık gelir (MRR)</span><span className="font-mono-num font-semibold text-white">{tlKisa(p.mrr)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-400">Tutundurma (son 90 gün)</span><span className="font-mono-num font-semibold text-emerald-300">{ozet ? yuzde(ozet.tutundurma) : '–'}</span></div>
                  </div>

                  <div>
                    <h3 className="text-[11.5px] font-semibold text-slate-400 mb-2">Özellikler</h3>
                    <ul className="flex flex-wrap gap-1.5">
                      {p.ozellikler.map((o: any) => (
                        <li key={o.ozellik_id} className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-white/[0.06] text-[11.5px] text-slate-200" title={o.aciklama}>
                          {o.ad}
                          <button type="button" aria-label={`${o.ad} özelliğini kaldır`} className="p-0.5 rounded-full text-slate-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                                  onClick={async () => { if (await onayla(`“${o.ad}” özelliği ${p.ad} paketinden kaldırılsın mı?`, 'Kaldır')) { if (await islem(() => api.del(`/api/paketler/${p.paket_id}/ozellik/${o.ozellik_id}`))) tazele(); } }}>
                            <X className="w-3 h-3" />
                          </button>
                        </li>
                      ))}
                      {!p.ozellikler.length && <li className="text-xs text-slate-500">Özellik yok</li>}
                    </ul>
                    {p.eksik_ozellikler.length > 0 && <OzellikEkle paket={p} tazele={tazele} />}
                  </div>

                  <div>
                    <h3 className="text-[11.5px] font-semibold text-slate-400 mb-2">Modeller</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {p.modeller.map((m: any) => (
                        <span key={m.model_id} title={m.aktif_mi ? undefined : 'Emekliye ayrıldı'}
                              className={`px-2.5 py-1 rounded-full text-[11.5px] ${m.aktif_mi ? 'bg-white/[0.06] text-slate-200' : 'bg-white/[0.03] text-slate-500 line-through'}`}>
                          {m.ad.replace('Solea ', '')}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Dugme kucuk onClick={() => setFiyat(p)}>Fiyatı güncelle</Dugme>
                    {p.satista_mi && (
                      <button type="button" onClick={() => yorungedeGoster(p.paket_id)}
                              className="flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-950 transition-opacity hover:opacity-90 cursor-pointer"
                              style={{ background: `linear-gradient(90deg, ${g.gradientFrom}, ${g.gradientTo})` }}>
                        Yörüngede filtrele
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <section className={`${PANEL} overflow-hidden`}>
            <div className="p-5 pb-0">
              <h2 className="font-display text-lg font-semibold text-white">Yapay zekâ modelleri</h2>
              <p className="text-xs text-slate-400 mt-0.5">Maliyet: 1 milyon token için şirketin ödediği tutar (USD). Emekliye ayrılan modeller paketlerden kaldırılabilir.</p>
            </div>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b border-white/[0.08] text-[11.5px] text-slate-400">
                  <th className={TH}>Model</th><th className={TH}>Tür</th><th className={TH}>Yayın</th><th className={`${TH} text-right`}>Girdi</th>
                  <th className={`${TH} text-right`}>Çıktı</th><th className={`${TH} text-right`}>Paket</th><th className={TH}>Durum</th><th className={TH}></th>
                </tr></thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {veri.modeller.map((m: any) => (
                    <tr key={m.model_id}>
                      <td className={`${TD} font-medium text-slate-100`}>{m.ad}</td>
                      <td className={`${TD} text-xs text-slate-300`}>{({ metin: 'Metin', kod: 'Kod', gorsel: 'Görsel', ses: 'Ses' } as any)[m.tur]}</td>
                      <td className={`${TD} text-xs font-mono-num text-slate-400`}>{tarih(m.yayin_tarihi)}</td>
                      <td className={`${TD} text-right font-mono-num text-xs text-slate-200`}>${Number(m.girdi_maliyet_milyon).toFixed(2)}</td>
                      <td className={`${TD} text-right font-mono-num text-xs text-slate-200`}>${Number(m.cikti_maliyet_milyon).toFixed(2)}</td>
                      <td className={`${TD} text-right font-mono-num text-xs text-slate-300`}>{m.paket_sayisi}</td>
                      <td className={`${TD} text-xs`}>{m.aktif_mi ? <span className="text-emerald-300">Kullanımda</span> : <span className="text-slate-400">Emekli</span>}</td>
                      <td className={`${TD} text-right`}>
                        {!m.aktif_mi && m.paket_sayisi > 0 && (
                          <Dugme kucuk tur="tehlike" onClick={async () => { if (await onayla(`${m.ad} tüm paketlerden kaldırılsın mı?`, 'Kaldır')) { if (await islem(() => api.del(`/api/modeller/${m.model_id}/paketler`))) tazele(); } }}>
                            Paketlerden kaldır
                          </Dugme>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <Pencere acik={!!fiyat} kapat={() => setFiyat(null)} baslik={`${fiyat?.ad ?? ''} fiyatını güncelle`} aciklama="Yeni fiyat bir sonraki ödeme döneminden itibaren geçerli olur.">
        {fiyat && <FiyatFormu paket={fiyat} vazgec={() => setFiyat(null)} bitti={(ok) => { if (ok) { setFiyat(null); tazele(); } }} />}
      </Pencere>
    </div>
  );
}

function OzellikEkle({ paket, tazele }: { paket: any; tazele: () => void }) {
  const [oid, setOid] = useState('');
  const { islem } = useBildirim();
  return (
    <form className="flex gap-2 mt-2" onSubmit={async (e) => { e.preventDefault(); if (await islem(() => api.post(`/api/paketler/${paket.paket_id}/ozellik`, { ozellik_id: oid }))) { setOid(''); tazele(); } }}>
      <Secim className="flex-1" deger={oid} degistir={setOid} bos="Özellik ekle…" secenekler={paket.eksik_ozellikler.map((o: any) => [o.ozellik_id, o.ad])} />
      <Dugme kucuk type="submit" aria-label="Özelliği ekle"><Plus className="w-3.5 h-3.5" />Ekle</Dugme>
    </form>
  );
}

function FiyatFormu({ paket, vazgec, bitti }: { paket: any; vazgec: () => void; bitti: (ok: boolean) => void }) {
  const [f, setF] = useState({ aylik_ucret: String(paket.aylik_ucret), yillik_ucret: String(paket.yillik_ucret) });
  const [bekliyor, setBekliyor] = useState(false);
  const { islem } = useBildirim();
  return (
    <form className="grid gap-3.5" noValidate onSubmit={async (e) => { e.preventDefault(); setBekliyor(true); bitti(await islem(() => api.post(`/api/paketler/${paket.paket_id}/fiyat`, f))); setBekliyor(false); }}>
      <div className="grid grid-cols-2 gap-3">
        <Alan etiket="Aylık ücret (₺)"><input type="number" step="0.01" className={GIRIS} value={f.aylik_ucret} onChange={(e) => setF({ ...f, aylik_ucret: e.target.value })} /></Alan>
        <Alan etiket="Yıllık ücret (₺)"><input type="number" step="0.01" className={GIRIS} value={f.yillik_ucret} onChange={(e) => setF({ ...f, yillik_ucret: e.target.value })} /></Alan>
      </div>
      <p className="text-xs text-slate-500" style={{ color: paketRengi(paket.ad) }}>Yıllık ücret, 12 aylık ücretin toplamından fazla olamaz.</p>
      <FormAltligi vazgec={vazgec} gonder="Fiyatı kaydet" bekliyor={bekliyor} />
    </form>
  );
}
