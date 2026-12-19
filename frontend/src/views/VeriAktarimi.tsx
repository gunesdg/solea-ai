// Veri aktarımı: CSV/JSON dışa aktarma (veritabanından canlı) ve içe aktarma geçmişi (veri_aktarimi tablosu).
import { useState } from 'react';
import { Download } from 'lucide-react';
import { api } from '../api';
import { formatTurkishInt, tarih } from '../bicim';
import { Alan, HataKutusu, PANEL, Secim, TD, TH, Yukleniyor, useVeri } from '../ui';

export default function VeriAktarimi({ secenekler }: { secenekler: any }) {
  const { veri, hata, yenile } = useVeri<any>('/api/veri');
  const [paket, setPaket] = useState('');
  const indir = (format: 'csv' | 'json') => { window.location.href = api.adres('/api/disa-aktar', { format, paket }); };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Veri aktarımı</h1>
        <p className="text-sm text-slate-400 mt-1">Aktif abonelikleri raporlama formatlarında dışa aktarın; CSV dosyalarından yapılan içe aktarımların kaydını inceleyin.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`${PANEL} p-5 flex flex-col justify-between gap-4`}>
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Dışa aktarılacak paket</h2>
            <p className="text-xs text-slate-400 mt-1">Boş bırakırsanız tüm aktif abonelikler (v_aktif_abonelikler görünümü) aktarılır.</p>
          </div>
          <Alan etiket="Paket"><Secim deger={paket} degistir={setPaket} secenekler={secenekler.paketler.map((p: any) => [p.paket_id, p.ad])} /></Alan>
        </div>
        <div className={`${PANEL} p-5 flex flex-col justify-between gap-4`}>
          <div>
            <h2 className="font-display text-lg font-semibold text-white">CSV tablosu indir</h2>
            <p className="text-xs text-slate-400 mt-1">Excel ile uyumlu, UTF-8 ve noktalı virgülle ayrılmış abonelik dökümü.</p>
          </div>
          <button type="button" onClick={() => indir('csv')} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:opacity-95 cursor-pointer">
            <Download className="w-4 h-4" />CSV olarak indir
          </button>
        </div>
        <div className={`${PANEL} p-5 flex flex-col justify-between gap-4`}>
          <div>
            <h2 className="font-display text-lg font-semibold text-white">JSON veri paketi</h2>
            <p className="text-xs text-slate-400 mt-1">API entegrasyonları ve veri ambarı aktarımı için yapısal JSON çıktısı.</p>
          </div>
          <button type="button" onClick={() => indir('json')} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 hover:opacity-95 cursor-pointer">
            <Download className="w-4 h-4" />JSON olarak indir
          </button>
        </div>
      </div>

      {hata ? <HataKutusu hata={hata} tekrar={yenile} /> : !veri ? <Yukleniyor /> : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <section className={`xl:col-span-8 ${PANEL} overflow-hidden`}>
            <div className="p-5 pb-0">
              <h2 className="font-display text-lg font-semibold text-white">İçe aktarım geçmişi</h2>
              <p className="text-xs text-slate-400 mt-0.5">Scripts/load_data.py her tabloyu temizleyip yükler; reddedilen kayıtlar nedenleriyle saklanır.</p>
            </div>
            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b border-white/[0.08] text-[11.5px] text-slate-400">
                  <th className={TH}>Tablo</th><th className={TH}>Zaman</th><th className={`${TH} text-right`}>Okunan</th><th className={`${TH} text-right`}>Eklenen</th><th className={`${TH} text-right`}>Reddedilen</th>
                </tr></thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {veri.aktarimlar.map((a: any) => (
                    <tr key={a.aktarim_id}>
                      <td className={TD}><div className="font-medium text-slate-100">{a.hedef_tablo}</div><div className="text-[11px] text-slate-500 font-mono-num">{a.kaynak_dosya}</div>{a.notlar && <div className="text-[11px] text-rose-300/90 mt-0.5">{a.notlar}</div>}</td>
                      <td className={`${TD} text-xs font-mono-num text-slate-400 whitespace-nowrap`}>{tarih(a.aktarim_zamani, true)}</td>
                      <td className={`${TD} text-right font-mono-num text-slate-300`}>{formatTurkishInt(a.okunan_kayit)}</td>
                      <td className={`${TD} text-right font-mono-num text-slate-100`}>{formatTurkishInt(a.eklenen_kayit)}</td>
                      <td className={`${TD} text-right font-mono-num ${a.reddedilen_kayit ? 'text-rose-300' : 'text-slate-500'}`}>{formatTurkishInt(a.reddedilen_kayit)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className={`xl:col-span-4 ${PANEL} p-5`}>
            <h2 className="font-display text-lg font-semibold text-white">Tablolardaki kayıt sayısı</h2>
            <p className="text-xs text-slate-400 mt-0.5 mb-3">SQL Server sistem kataloğundan</p>
            <ul className="divide-y divide-white/[0.06] text-sm">
              {veri.tablolar.map((t: any) => (
                <li key={t.tablo} className="flex justify-between py-1.5"><span className="text-slate-300">{t.tablo}</span><span className="font-mono-num text-slate-100">{formatTurkishInt(t.kayit)}</span></li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
