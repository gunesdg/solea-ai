// SQL sorgu paneli: 30 analiz sorgusu (numara, ad, amaç, teknik, kod, parametre, çalıştır, sonuç, kayıt sayısı)
// ve yönetim ekranlarının çalıştırdığı INSERT / UPDATE / DELETE komutlarının kodları.
import { useMemo, useState } from 'react';
import { Copy, Database, Loader2, Play } from 'lucide-react';
import { api } from '../api';
import { Dugme, GIRIS, HataKutusu, PANEL, Yukleniyor, useVeri } from '../ui';

const ANAHTAR = new Set(['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'EXISTS', 'JOIN', 'LEFT', 'INNER', 'ON', 'AS', 'GROUP', 'BY', 'ORDER',
  'HAVING', 'TOP', 'DISTINCT', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'WITH', 'OVER', 'PARTITION', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET',
  'DELETE', 'OUTPUT', 'INSERTED', 'BETWEEN', 'LIKE', 'IS', 'NULL', 'DESC', 'ASC', 'WITHIN', 'CROSS', 'APPLY', 'UNION', 'ALL']);
const FONK = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'ROUND', 'COALESCE', 'LAG', 'ROW_NUMBER', 'STRING_AGG', 'CONVERT', 'CAST', 'DATEADD',
  'DATEDIFF', 'DATEFROMPARTS', 'CONCAT', 'LOWER', 'UPPER', 'TRIM', 'LTRIM', 'RTRIM', 'STRING_SPLIT', 'SYSDATETIME', 'YEAR', 'MONTH']);
const kac = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function renklendir(sql: string) {
  const desen = /(--[^\n]*)|(N?'(?:[^']|'')*')|(@\w+)|\b([A-Za-z_]+)\b/g;
  let cikti = '', son = 0, m: RegExpExecArray | null;
  while ((m = desen.exec(sql))) {
    cikti += kac(sql.slice(son, m.index));
    const [tam, yorum, metin, param, kelime] = m;
    if (yorum) cikti += `<span class="c">${kac(yorum)}</span>`;
    else if (metin) cikti += `<span class="s">${kac(metin)}</span>`;
    else if (param) cikti += `<span class="p">${param}</span>`;
    else if (kelime === kelime.toUpperCase() && ANAHTAR.has(kelime)) cikti += `<span class="k">${kelime}</span>`;
    else if (FONK.has(kelime.toUpperCase())) cikti += `<span class="n">${kelime}</span>`;
    else cikti += kac(tam);
    son = desen.lastIndex;
  }
  return cikti + kac(sql.slice(son));
}

const GRUPLAR = ['İleri düzey', 'JOIN', 'LEFT JOIN', 'GROUP BY', 'HAVING', 'SUBQUERY', 'CORRELATED SUBQUERY', 'CASE WHEN', 'VIEW', 'WINDOW', 'CTE (WITH)', 'LIKE', 'BETWEEN', 'IN', 'DISTINCT'];

export default function Sorgular() {
  const { veri, hata } = useVeri<any>('/api/sorgular');
  const [sekme, setSekme] = useState<'select' | 'crud'>('select');
  const [grup, setGrup] = useState<string | null>(null);
  const [secili, setSecili] = useState(1);
  const liste = useMemo(() => {
    if (!veri) return [];
    return veri.select.filter((s: any) => !grup || (grup === 'İleri düzey' ? s.ileri
      : grup === 'JOIN' ? s.teknikler.some((t: string) => t.includes('JOIN'))
      : grup === 'WINDOW' ? s.teknikler.some((t: string) => t.startsWith('WINDOW'))
      : grup === 'SUBQUERY' ? s.teknikler.some((t: string) => t.includes('SUBQUERY'))
      : s.teknikler.includes(grup)));
  }, [veri, grup]);

  if (hata) return <HataKutusu hata={hata} />;
  if (!veri) return <Yukleniyor />;
  const aktif = veri.select.find((s: any) => s.no === secili) ?? veri.select[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">SQL sorguları</h1>
        <p className="text-sm text-slate-400 mt-1">SQL Server üzerinde çalışan analiz sorguları. Bir sorgu seçin, parametreleri girin ve güncel veriyle çalıştırın.</p>
      </div>

      <div className="flex gap-1 p-1 rounded-xl bg-[#120E24]/90 border border-white/[0.09] w-fit" role="tablist">
        {([['select', `Analiz sorguları (${veri.select.length})`], ['crud', `Veri değiştiren komutlar (${veri.crud.length})`]] as const).map(([id, ad]) => (
          <button key={id} role="tab" aria-selected={sekme === id} type="button" onClick={() => setSekme(id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${sekme === id ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'}`}>
            {ad}
          </button>
        ))}
      </div>

      {sekme === 'select' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {GRUPLAR.map((g) => (
                <button key={g} type="button" onClick={() => setGrup(grup === g ? null : g)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${grup === g ? 'bg-amber-400 text-slate-950 border-amber-300' : 'bg-white/[0.03] text-slate-300 border-white/10 hover:border-white/25'}`}>
                  {g}
                </button>
              ))}
            </div>
            <div className={`${PANEL} divide-y divide-white/[0.06] max-h-[70vh] overflow-y-auto`}>
              {liste.map((s: any) => (
                <button key={s.no} type="button" onClick={() => setSecili(s.no)}
                        className={`w-full text-left px-4 py-3 flex gap-3 cursor-pointer transition-colors ${secili === s.no ? 'bg-white/[0.07]' : 'hover:bg-white/[0.035]'}`}>
                  <span className={`font-display font-bold text-lg font-mono-num w-7 shrink-0 text-right ${secili === s.no ? 'text-amber-300' : 'text-slate-500'}`}>{s.no}</span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-slate-100">{s.ad}</span>
                    {s.ileri && <span className="text-[10.5px] text-amber-300">İleri düzey analiz</span>}
                  </span>
                </button>
              ))}
              {!liste.length && <p className="p-4 text-xs text-slate-500">Bu teknikle sorgu yok.</p>}
            </div>
          </div>
          <div className="xl:col-span-8"><SorguEditoru key={aktif.no} s={aktif} /></div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-400 max-w-3xl">Bu komutlar yönetim ekranlarındaki düğmelerin çalıştırdığı SQL'in aynısıdır. <code className="text-amber-300">@ad</code> değerleri sürücüye ayrı parametre olarak gönderilir; kullanıcının yazdığı metin SQL'e eklenmez.</p>
          {veri.crud.map((c: any) => (
            <div key={c.kod} className={`${PANEL} p-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <p className="text-sm text-white font-semibold"><span className="font-mono-num text-amber-300 mr-2">{c.kod}</span>{c.ad}</p>
                <span className="text-xs text-slate-400">{c.tur} · {c.ekran} ekranı</span>
              </div>
              <pre className="sql-kod p-4 rounded-xl bg-[#080613] border border-white/[0.07] text-xs font-mono-num text-slate-200 overflow-x-auto leading-relaxed"
                   dangerouslySetInnerHTML={{ __html: renklendir(c.sql) }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SorguEditoru({ s }: { s: any }) {
  const [params, setParams] = useState<Record<string, string>>(() => Object.fromEntries(s.parametreler.map((p: any) => [p.ad, String(p.varsayilan)])));
  const [sonuc, setSonuc] = useState<any>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [calisiyor, setCalisiyor] = useState(false);
  const [kopyalandi, setKopyalandi] = useState(false);
  const calistir = async () => {
    setCalisiyor(true); setHata(null);
    try { setSonuc(await api.post(`/api/sorgu/${s.no}`, params)); } catch (e: any) { setHata(e.message); setSonuc(null); } finally { setCalisiyor(false); }
  };
  const bicim = (v: any) => v === null ? <span className="text-slate-500">NULL</span>
    : typeof v === 'number' ? (Number.isInteger(v) ? v.toLocaleString('tr-TR') : v.toLocaleString('tr-TR', { maximumFractionDigits: 4 }))
    : typeof v === 'boolean' ? (v ? 'Evet' : 'Hayır') : String(v);

  return (
    <div className="rounded-2xl bg-[#120E24]/90 border border-white/[0.08] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-400 flex items-center gap-2"><Database className="w-4 h-4 text-cyan-400" />Sorgu {s.no}{s.ileri && <span className="text-amber-300">· İleri düzey analiz</span>}</p>
          <h2 className="font-display text-lg font-semibold text-white mt-1">{s.ad}</h2>
          <p className="text-xs text-slate-400 mt-0.5">{s.amac}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-1">
        {s.teknikler.map((t: string) => <span key={t} className="px-2 py-0.5 rounded-md border border-white/10 text-[10.5px] text-slate-300 font-mono-num">{t}</span>)}
      </div>
      <pre className="sql-kod p-4 rounded-xl bg-[#080613] border border-white/[0.07] text-xs font-mono-num text-slate-200 overflow-x-auto leading-relaxed"
           dangerouslySetInnerHTML={{ __html: renklendir(s.sql.trim()) }} />
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); calistir(); }}>
        {s.parametreler.map((p: any) => (
          <label key={p.ad} className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-medium text-slate-400">{p.etiket} <span className="text-amber-300/80 font-mono-num">@{p.ad}</span></span>
            <input className={`${GIRIS} font-mono-num`} type={p.tur === 'date' ? 'date' : p.tur === 'number' ? 'number' : 'text'} step="any"
                   value={params[p.ad]} onChange={(e) => setParams({ ...params, [p.ad]: e.target.value })} />
          </label>
        ))}
        <Dugme tur="ana" type="submit" disabled={calisiyor}>
          {calisiyor ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}Sorguyu çalıştır
        </Dugme>
        <Dugme tur="metin" onClick={async () => { await navigator.clipboard?.writeText(s.sql.trim()).catch(() => {}); setKopyalandi(true); setTimeout(() => setKopyalandi(false), 1600); }}>
          <Copy className="w-3.5 h-3.5" />{kopyalandi ? 'Kopyalandı' : 'Kodu kopyala'}
        </Dugme>
      </form>

      {hata && <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-100">{hata}</div>}
      {sonuc && (
        sonuc.kayit_sayisi === 0 ? (
          <p className="text-xs text-slate-400">Sorgu sonuç döndürmedi. Parametreleri değiştirip tekrar deneyin (ör. daha geniş bir tarih aralığı).</p>
        ) : (
          <>
            <p className="text-xs text-emerald-300">Sorgu yürütüldü · <span className="font-mono-num font-semibold">{sonuc.kayit_sayisi.toLocaleString('tr-TR')} kayıt</span> · {sonuc.sure_ms} ms{sonuc.kirpildi && ' · ilk 500 satır gösteriliyor'}</p>
            <div className="overflow-auto max-h-[420px] rounded-xl border border-white/[0.07]">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[#1A1433]"><tr className="text-slate-400">
                  {sonuc.kolonlar.map((k: string, i: number) => <th key={k} className={`py-2.5 px-3 font-medium whitespace-nowrap ${typeof sonuc.satirlar[0][i] === 'number' ? 'text-right' : ''}`}>{k}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {sonuc.satirlar.map((r: any[], i: number) => (
                    <tr key={i} className="hover:bg-white/[0.03]">
                      {r.map((v, j) => <td key={j} className={`py-2 px-3 font-mono-num text-slate-200 whitespace-nowrap ${typeof v === 'number' ? 'text-right' : ''}`}>{bicim(v)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      )}
    </div>
  );
}
