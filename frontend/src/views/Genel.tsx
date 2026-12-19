// Genel bakış: yüklenen tasarımdaki güneş/yörünge görseli, KPI ızgarası ve gelir grafikleri.
// Tüm sayılar /api/dashboard üzerinden SQL Server'dan canlı gelir.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownRight, ArrowUpRight, Minus, Pause, Play, RotateCcw } from 'lucide-react';
import { ayAdi, formatTurkishCurrencyCompact, formatTurkishInt, gorece, tl, tlKisa, yuzde } from '../bicim';
import { PAKET_GORUNUM, YORUNGE_SIRASI, paketRengi } from '../paketler';
import { Dugme, HataKutusu, PANEL, GIRIS, Yukleniyor, useVeri } from '../ui';
import type { NavSection, PanelFiltre } from '../App';

type Dash = any;

// ============================================================================ GÜNEŞ VE YÖRÜNGE
const STAR_FIELD = [
  { x: 42, y: 58, r: 1.2, o: 0.45 }, { x: 96, y: 112, r: 0.9, o: 0.3 }, { x: 438, y: 74, r: 1.3, o: 0.45 },
  { x: 462, y: 184, r: 1.0, o: 0.35 }, { x: 64, y: 392, r: 1.1, o: 0.35 }, { x: 422, y: 416, r: 1.4, o: 0.5 },
  { x: 356, y: 46, r: 0.9, o: 0.35 }, { x: 140, y: 448, r: 1.0, o: 0.3 }, { x: 452, y: 318, r: 0.9, o: 0.28 },
  { x: 36, y: 244, r: 1.2, o: 0.4 },
];

interface YorungePaket { paket_id: number; paket: string; abone: number; mrr: number; aciklama?: string; buyume?: number | null; tutundurma?: number | null }

function SolarOrbitViz({
  paketler, seciliPaket, paketSec, toplamMrr, toplamAbone,
}: { paketler: YorungePaket[]; seciliPaket: number | null; paketSec: (id: number | null) => void; toplamMrr: number; toplamAbone: number }) {
  const [uzerinde, setUzerinde] = useState<number | null>(null);
  const [duraklat, setDuraklat] = useState(false);
  const odak = uzerinde ?? seciliPaket;
  const odakPaket = paketler.find((p) => p.paket_id === odak) ?? null;
  const gosterilenMrr = formatTurkishCurrencyCompact(uzerinde ? paketler.find((p) => p.paket_id === uzerinde)?.mrr ?? 0 : toplamMrr);
  const cx = 250, cy = 250;
  const sirali = YORUNGE_SIRASI.map((ad) => paketler.find((p) => p.paket === ad)).filter(Boolean) as YorungePaket[];

  return (
    <div className="relative flex flex-col items-center justify-between select-none">
      <div className="w-full flex items-center justify-between gap-3 mb-1 px-1">
        <span className="text-xs text-slate-400 truncate">
          {seciliPaket === null ? 'Tüm paket yörüngeleri aktif' : `Seçili yörünge: ${paketler.find((p) => p.paket_id === seciliPaket)?.paket ?? ''}`}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {seciliPaket !== null && (
            <Dugme kucuk tur="vurgu" onClick={() => paketSec(null)}><RotateCcw className="w-3 h-3" />Tümünü göster</Dugme>
          )}
          <Dugme kucuk onClick={() => setDuraklat((d) => !d)}>
            {duraklat ? <Play className="w-3 h-3 text-amber-400" /> : <Pause className="w-3 h-3 text-amber-400" />}
            {duraklat ? 'Oynat' : 'Duraklat'}
          </Dugme>
        </div>
      </div>

      <div className="relative w-full max-w-[490px] aspect-square flex items-center justify-center">
        <div
          className="pointer-events-none absolute inset-6 rounded-full blur-3xl transition-all duration-500"
          style={{
            background: odakPaket
              ? `radial-gradient(circle, ${PAKET_GORUNUM[odakPaket.paket]?.glowColor} 0%, rgba(251, 146, 60, 0.14) 38%, transparent 72%)`
              : 'radial-gradient(circle, rgba(251, 146, 60, 0.28) 0%, rgba(244, 63, 94, 0.14) 34%, rgba(139, 92, 246, 0.08) 60%, transparent 74%)',
          }}
        />
        <svg viewBox="0 0 500 500" className="w-full h-full overflow-visible" role="img" aria-label="Paketlere göre aktif abonelerin yörünge görünümü">
          <defs>
            <radialGradient id="soleaSunCore" cx="42%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#FFF7C2" /><stop offset="28%" stopColor="#FFC847" />
              <stop offset="68%" stopColor="#FF7A2F" /><stop offset="100%" stopColor="#E11D48" />
            </radialGradient>
            <radialGradient id="soleaSunCorona" cx="50%" cy="50%" r="50%">
              <stop offset="45%" stopColor="#FB923C" stopOpacity="0.48" />
              <stop offset="75%" stopColor="#F43F5E" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
            </radialGradient>
            <filter id="orbitGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {STAR_FIELD.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#E9D5FF" opacity={s.o} />)}

          {[...sirali].reverse().map((p, revIdx) => {
            const g = PAKET_GORUNUM[p.paket];
            const vurgulu = odak === p.paket_id;
            const soluk = odak !== null && odak !== p.paket_id;
            const noktaYaricap = p.paket === 'Ücretsiz' ? 2.2 : p.paket === 'Plus' ? 2.5 : 2.8;
            const nokta = p.abone > 0 ? Math.min(140, Math.max(1, Math.round(p.abone / g.aboneBasinaNokta))) : 0;
            const noktalar = Array.from({ length: nokta }, (_, i) => {
              const a = (i / nokta) * Math.PI * 2;
              return { x: cx + Math.cos(a) * g.orbitRadius, y: cy + Math.sin(a) * g.orbitRadius, parlak: i % Math.max(6, Math.floor(nokta / 4)) === 0 };
            });
            const pa = (revIdx * 1.45 + 0.35) * Math.PI * 0.5;
            const px = cx + Math.cos(pa) * g.orbitRadius, py = cy + Math.sin(pa) * g.orbitRadius;
            return (
              <g key={p.paket_id} onMouseEnter={() => setUzerinde(p.paket_id)} onMouseLeave={() => setUzerinde(null)}
                 onClick={() => paketSec(seciliPaket === p.paket_id ? null : p.paket_id)}
                 className="cursor-pointer transition-opacity duration-300" style={{ opacity: soluk ? 0.28 : 1 }}>
                <circle cx={cx} cy={cy} r={g.orbitRadius} fill="none" stroke="transparent" strokeWidth={22} />
                <circle cx={cx} cy={cy} r={g.orbitRadius} fill="none" stroke={g.color} strokeWidth={vurgulu ? 2 : 1}
                        strokeOpacity={vurgulu ? 0.65 : 0.2} filter={vurgulu ? 'url(#orbitGlow)' : undefined} />
                <g className={`${g.speedClass} ${duraklat || vurgulu ? 'orbit-paused' : ''}`} style={{ transformOrigin: `${cx}px ${cy}px` }}>
                  {noktalar.map((d, i) => (
                    <circle key={i} cx={d.x} cy={d.y} r={vurgulu && d.parlak ? noktaYaricap + 1.1 : noktaYaricap} fill={g.color} opacity={d.parlak ? 0.95 : 0.72} />
                  ))}
                  <circle cx={px} cy={py} r={vurgulu ? 7.5 : 5.5} fill={g.color} opacity={0.32} />
                  <circle cx={px} cy={py} r={vurgulu ? 4.8 : 3.6} fill="#FFFFFF" stroke={g.color} strokeWidth={2} filter="url(#orbitGlow)" />
                </g>
              </g>
            );
          })}

          {sirali.map((p, i) => {
            const g = PAKET_GORUNUM[p.paket];
            const vurgulu = odak === p.paket_id;
            const soluk = odak !== null && odak !== p.paket_id;
            const aci = ((-125 + i * 6) * Math.PI) / 180;
            const lx = cx + Math.cos(aci) * g.orbitRadius, ly = cy + Math.sin(aci) * g.orbitRadius;
            return (
              <g key={`e-${p.paket_id}`} onMouseEnter={() => setUzerinde(p.paket_id)} onMouseLeave={() => setUzerinde(null)}
                 onClick={() => paketSec(seciliPaket === p.paket_id ? null : p.paket_id)}
                 className="cursor-pointer transition-opacity duration-300" style={{ opacity: soluk ? 0.32 : 1 }}>
                <rect x={lx - 92} y={ly - 11} width={90} height={20} rx={6} fill="#0D091D" fillOpacity={vurgulu ? 0.94 : 0.8}
                      stroke={g.color} strokeOpacity={vurgulu ? 0.7 : 0.25} strokeWidth={1} />
                <text x={lx - 47} y={ly + 2.5} textAnchor="middle" className="text-[10.5px] font-semibold" fill={vurgulu ? g.color : '#F8FAFC'}>
                  {p.paket}{' '}<tspan fill={g.color} style={{ fontWeight: 600 }}>{formatTurkishInt(p.abone)}</tspan>
                </text>
              </g>
            );
          })}

          <g onClick={() => paketSec(null)} className="cursor-pointer">
            <circle cx={cx} cy={cy} r={88} fill="url(#soleaSunCorona)" className="animate-solar-breathe" style={{ transformOrigin: `${cx}px ${cy}px` }} />
            <circle cx={cx} cy={cy} r={74} fill="none" stroke="#FDBA74" strokeWidth={1} strokeDasharray="6 10" strokeOpacity={0.55}
                    className={duraklat ? '' : 'animate-orbit-fast'} style={{ transformOrigin: `${cx}px ${cy}px` }} />
            <circle cx={cx} cy={cy} r={67} fill="url(#soleaSunCore)" filter="url(#orbitGlow)" />
            <circle cx={cx} cy={cy} r={65.5} fill="none" stroke="#FEF08A" strokeOpacity={0.45} strokeWidth={1.2} />
          </g>
        </svg>

        <button type="button" onClick={() => paketSec(null)}
                className="absolute inset-0 m-auto w-[130px] h-[130px] rounded-full flex flex-col items-center justify-center text-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">
          <span className="text-[10.5px] font-semibold tracking-wide text-[#2A0E05]/80 mb-0.5">
            {uzerinde ? `${paketler.find((p) => p.paket_id === uzerinde)?.paket} MRR` : 'Aylık gelir (MRR)'}
          </span>
          <motion.span key={gosterilenMrr.value + gosterilenMrr.unit} initial={{ opacity: 0.5, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
                       transition={{ duration: 0.2 }} className="font-display text-[23px] leading-tight font-bold text-[#1B0904] font-mono-num">
            {gosterilenMrr.value}{' '}{gosterilenMrr.unit && <span className="text-[17px]">{gosterilenMrr.unit}</span>}
          </motion.span>
          <span className="mt-1 text-[10px] font-semibold text-[#3B1306]/80">
            {odakPaket ? `${formatTurkishInt(odakPaket.abone)} abone` : `${formatTurkishInt(toplamAbone)} toplam abone`}
          </span>
        </button>
      </div>

      <div className="w-full max-w-[490px] mt-1 space-y-2.5">
        <AnimatePresence mode="wait">
          {odakPaket ? (
            <motion.div key={odakPaket.paket_id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10">
              <div className="flex items-center gap-2 text-xs font-semibold text-white min-w-0">
                <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: paketRengi(odakPaket.paket) }} />
                <span>{odakPaket.paket} paketi</span>
                <span className="text-slate-300 font-normal truncate">{odakPaket.aciklama}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 text-xs font-mono-num" title="Son 90 gün">
                {odakPaket.buyume !== null && odakPaket.buyume !== undefined && (
                  <span className={odakPaket.buyume >= 0 ? 'text-emerald-300 font-semibold' : 'text-rose-300 font-semibold'}>
                    {odakPaket.buyume >= 0 ? '+' : ''}{yuzde(odakPaket.buyume)} büyüme
                  </span>
                )}
                {odakPaket.tutundurma !== null && odakPaket.tutundurma !== undefined && (
                  <span className="text-slate-200">{yuzde(odakPaket.tutundurma)} tutundurma</span>
                )}
              </div>
            </motion.div>
          ) : (
            <motion.p key="ipucu" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center text-xs text-slate-400 py-1.5">
              Her nokta 10 aktif aboneyi (Ücretsiz yörüngesinde 25) temsil eder · Bir yörüngeye tıklayarak tüm paneli o pakete filtreleyin
            </motion.p>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-4 gap-2">
          {sirali.map((p) => {
            const secili = seciliPaket === p.paket_id;
            const g = PAKET_GORUNUM[p.paket];
            return (
              <button key={p.paket_id} type="button" onMouseEnter={() => setUzerinde(p.paket_id)} onMouseLeave={() => setUzerinde(null)}
                      onClick={() => paketSec(secili ? null : p.paket_id)}
                      className={`relative flex flex-col items-start px-3 py-2 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                        secili ? 'bg-white/[0.09] border-white/30 shadow-sm' : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.06] hover:border-white/20'
                      }`}
                      style={{ boxShadow: secili ? `0 0 22px -6px ${g.glowColor}` : undefined }}>
                <div className="w-full flex items-center justify-between gap-1 mb-0.5">
                  <span className="text-[11px] font-semibold text-slate-200 whitespace-nowrap">{p.paket}</span>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                </div>
                <span className="font-mono-num text-sm font-bold" style={{ color: g.color }}>{formatTurkishInt(p.abone)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================ KPI IZGARASI
function useAnimatedValue(target: number, duration = 420): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);
  useEffect(() => {
    const start = currentRef.current, diff = target - start;
    if (Math.abs(diff) < 0.01) { currentRef.current = target; setDisplay(target); return; }
    let rafId = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / duration);
      const next = start + diff * (1 - Math.pow(1 - t, 3));
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);
  return display;
}

function MiniSparkline({ points, color, id }: { points: number[]; color: string; id: string }) {
  const width = 92, height = 30;
  const min = Math.min(...points), max = Math.max(...points), span = max - min || 1;
  const coords = points.map((v, i) => ({ x: (i / (points.length - 1)) * width, y: height - 4 - ((v - min) / span) * (height - 8) }));
  const line = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const last = coords[coords.length - 1];
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" /><stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L ${width} ${height} L 0 ${height} Z`} fill={`url(#spark-${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="3" fill="#0B0818" stroke={color} strokeWidth="2" />
    </svg>
  );
}

function KpiGrid({ d, git }: { d: Dash; git: (s: NavSection) => void }) {
  const k = d.kpi, s = d.seriler;
  const aSubs = useAnimatedValue(k.aktif_abone), aCol = useAnimatedValue(k.gelir), aMau = useAnimatedValue(k.aktif_kullanici);
  const aChurn = useAnimatedValue(k.iptal_orani), aPaid = useAnimatedValue(k.ucretli_abone), aTic = useAnimatedValue(k.acik_talep);
  const pay = k.aktif_abone ? (100 * k.ucretli_abone) / k.aktif_abone : 0;
  const kartlar = [
    { id: 'subs', deger: formatTurkishInt(aSubs), ad: 'Aktif abone', alt: `${tlKisa(k.mrr)} aylık tekrarlayan gelir`, seri: s.aktif_abone, iyi: 1, renk: '#FBBF24', glow: 'rgba(251, 191, 36, 0.22)', hedef: 'subscriptions' },
    { id: 'col', deger: tlKisa(aCol), ad: 'Seçili dönemde tahsilat', alt: 'Başarılı ödemeler', seri: s.gelir, iyi: 1, renk: '#34D399', glow: 'rgba(52, 211, 153, 0.22)', hedef: 'payments' },
    { id: 'mau', deger: formatTurkishInt(aMau), ad: 'Son 30 günde aktif kullanıcı', alt: 'Dönem sonuna göre', seri: s.aktif_kullanici, iyi: 1, renk: '#22D3EE', glow: 'rgba(34, 211, 238, 0.22)', hedef: 'users' },
    { id: 'churn', deger: yuzde(aChurn), ad: 'İptal oranı', alt: `${formatTurkishInt(k.iptal)} ücretli abonelik iptal edildi`, seri: s.iptal, iyi: -1, renk: '#FB7185', glow: 'rgba(251, 113, 133, 0.22)', hedef: 'subscriptions' },
    { id: 'paid', deger: formatTurkishInt(aPaid), ad: 'Ücretli abone', alt: `Aktif abonelerin ${yuzde(pay)} kadarı`, seri: s.ucretli_abone, iyi: 1, renk: '#A78BFA', glow: 'rgba(167, 139, 250, 0.24)', hedef: 'packages' },
    { id: 'tic', deger: formatTurkishInt(aTic), ad: 'Bekleyen destek talebi', alt: k.acil_talep ? `${k.acil_talep} tanesi yüksek öncelikli` : 'Yüksek öncelikli talep yok', seri: s.talep, iyi: -1, renk: '#38BDF8', glow: 'rgba(56, 189, 248, 0.22)', hedef: 'tickets' },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 h-full content-center">
      {kartlar.map((c) => {
        const deg = c.seri.degisim as number | null;
        const yon = deg === null || Math.abs(deg) < 0.05 ? 0 : deg > 0 ? 1 : -1;
        const iyi = yon === 0 ? null : yon * c.iyi > 0;
        return (
          <button key={c.id} type="button" onClick={() => git(c.hedef as NavSection)}
                  className="group relative flex flex-col justify-between p-4 rounded-2xl bg-[#120E24]/85 border border-white/[0.08] hover:border-white/20 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  style={{ backgroundImage: `radial-gradient(circle at 92% 14%, ${c.glow}, transparent 58%)` }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-display font-mono-num text-[28px] sm:text-[31px] font-bold tracking-tight leading-none block" style={{ color: c.id === 'subs' ? '#FBBF24' : '#F8FAFC' }}>
                  {c.deger}
                </span>
                <span className="mt-2 block text-[13.5px] font-semibold text-slate-100">{c.ad}</span>
              </div>
              <MiniSparkline points={c.seri.dizi} color={c.renk} id={c.id} />
            </div>
            <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
              <span className="text-[11.5px] text-slate-400 truncate">{c.alt}</span>
              <span className="inline-flex items-center gap-0.5 text-[11px] font-mono-num font-semibold shrink-0"
                    title="Son 30 gün, önceki 30 güne göre"
                    style={{ color: iyi === true ? '#34D399' : iyi === false ? '#FB7185' : '#94A3B8' }}>
                {yon === 1 && <ArrowUpRight className="w-3.5 h-3.5" />}
                {yon === -1 && <ArrowDownRight className="w-3.5 h-3.5" />}
                {yon === 0 && <Minus className="w-3.5 h-3.5" />}
                {deg === null ? 'Veri yok' : yon === 0 ? 'Sabit' : `${deg > 0 ? '+' : '−'}%${Math.abs(deg).toLocaleString('tr-TR')}`}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================ GELİR VE PAKET SAĞLIĞI
const HAREKET_YAZI: Record<string, (h: any) => string> = {
  yeni: (h) => `${h.paket} aboneliği başlattı${h.odeme_periyodu === 'yillik' ? ' (yıllık)' : ''}`,
  yukseltme: (h) => `${h.eski_paket} → ${h.paket} yükseltti`,
  dusurme: (h) => `${h.eski_paket} → ${h.paket} düşürdü`,
  iptal: (h) => `${h.paket} aboneliğini iptal etti`,
};

function RevenueAnalytics({ d, seciliAd, paketSec, veriSonu }: { d: Dash; seciliAd: string | null; paketSec: (id: number | null) => void; veriSonu: string }) {
  const [mod, setMod] = useState<'gelir' | 'abone'>('gelir');
  const seri = d.aylik_paket as { ay: string; ekip: number; pro: number; plus: number; abone: number }[];
  const [uzerindeAy, setUzerindeAy] = useState<number>(seri.length - 1);
  useEffect(() => setUzerindeAy(seri.length - 1), [seri.length]);
  const deger = (p: any) => (seciliAd === 'Ekip' ? p.ekip : seciliAd === 'Pro' ? p.pro : seciliAd === 'Plus' ? p.plus : seciliAd === 'Ücretsiz' ? 0 : p.ekip + p.pro + p.plus);
  const maxGelir = Math.max(1, ...seri.map(deger));
  const maxAbone = Math.max(1, ...seri.map((p) => p.abone));
  const aktif = seri[uzerindeAy] ?? seri[seri.length - 1];
  const bin = (n: number) => Math.round(n / 1000).toLocaleString('tr-TR');
  const paketMrr = Object.fromEntries((d.yorunge as any[]).map((y) => [y.paket, y.mrr]));
  const toplamUcretliMrr = (paketMrr['Ekip'] ?? 0) + (paketMrr['Pro'] ?? 0) + (paketMrr['Plus'] ?? 0) || 1;
  const toplamAbone = (d.yorunge as any[]).reduce((t, y) => t + y.abone, 0) || 1;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className={`xl:col-span-7 ${PANEL} p-5 flex flex-col justify-between`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Gelir ve büyüme ivmesi</h2>
            <p className="text-xs text-slate-400 mt-0.5">Son 8 ay: ücretli paketlerden tahsilat ve ay sonundaki aktif abone sayısı</p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <button type="button" onClick={() => setMod('gelir')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${mod === 'gelir' ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'}`}>
              Gelir (₺ bin)
            </button>
            <button type="button" onClick={() => setMod('abone')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${mod === 'abone' ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-semibold' : 'text-slate-300 hover:text-white'}`}>
              Abone hacmi
            </button>
          </div>
        </div>

        {aktif && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] mb-5 text-xs">
            <div className="flex items-center gap-2 text-slate-200 font-semibold">
              <span className="text-amber-300">{ayAdi(aktif.ay, true)}</span>
              <span className="text-slate-500">·</span>
              <span className="font-mono-num text-slate-300">
                {mod === 'gelir' ? `Toplam ₺${bin(deger(aktif))} bin` : `${formatTurkishInt(aktif.abone)} aktif abone`}
              </span>
            </div>
            <div className="flex items-center gap-4 text-[11.5px] font-mono-num">
              <span className="inline-flex items-center gap-1.5 text-rose-300"><span className="w-2 h-2 rounded-full bg-rose-400" />Ekip ₺{bin(aktif.ekip)}b</span>
              <span className="inline-flex items-center gap-1.5 text-amber-300"><span className="w-2 h-2 rounded-full bg-amber-400" />Pro ₺{bin(aktif.pro)}b</span>
              <span className="inline-flex items-center gap-1.5 text-cyan-300"><span className="w-2 h-2 rounded-full bg-cyan-400" />Plus ₺{bin(aktif.plus)}b</span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-8 gap-2.5 sm:gap-3.5 items-end h-[210px] pt-4 px-1">
          {seri.map((p, idx) => {
            const vurgu = uzerindeAy === idx;
            const toplam = deger(p);
            const yukseklik = mod === 'gelir' ? Math.max(4, (toplam / maxGelir) * 100) : Math.max(8, (p.abone / maxAbone) * 100);
            const pay = (v: number) => (toplam > 0 ? (v / toplam) * 100 : 0);
            return (
              <button key={p.ay} type="button" onMouseEnter={() => setUzerindeAy(idx)} onFocus={() => setUzerindeAy(idx)}
                      className="group flex flex-col items-center h-full justify-end gap-2 cursor-pointer focus:outline-none" aria-label={ayAdi(p.ay, true)}>
                <div className="w-full h-[170px] flex items-end justify-center">
                  {mod === 'gelir' ? (
                    <motion.div initial={{ scaleY: 0.2, opacity: 0.4 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ duration: 0.35, delay: idx * 0.03 }}
                                style={{ height: `${yukseklik}%`, transformOrigin: 'bottom' }}
                                className={`w-full max-w-[38px] rounded-t-xl overflow-hidden flex flex-col-reverse transition-all duration-200 ${vurgu ? 'ring-2 ring-amber-300/70 brightness-110' : 'opacity-85 group-hover:opacity-100'}`}>
                      {seciliAd === 'Ücretsiz' ? (
                        <div className="h-full" style={{ background: 'linear-gradient(180deg, #C4B5FD 0%, #8B5CF6 100%)' }} />
                      ) : (
                        <>
                          {(!seciliAd || seciliAd === 'Ekip') && <div style={{ height: seciliAd ? '100%' : `${pay(p.ekip)}%`, background: 'linear-gradient(180deg, #FB7185 0%, #E11D48 100%)' }} />}
                          {(!seciliAd || seciliAd === 'Pro') && <div style={{ height: seciliAd ? '100%' : `${pay(p.pro)}%`, background: 'linear-gradient(180deg, #FCD34D 0%, #F59E0B 100%)' }} />}
                          {(!seciliAd || seciliAd === 'Plus') && <div style={{ height: seciliAd ? '100%' : `${pay(p.plus)}%`, background: 'linear-gradient(180deg, #67E8F9 0%, #06B6D4 100%)' }} />}
                        </>
                      )}
                    </motion.div>
                  ) : (
                    <motion.div initial={{ scaleY: 0.2, opacity: 0.4 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ duration: 0.35, delay: idx * 0.03 }}
                                style={{ height: `${yukseklik}%`, transformOrigin: 'bottom', background: 'linear-gradient(180deg, #22D3EE 0%, #8B5CF6 100%)' }}
                                className={`w-full max-w-[38px] rounded-t-xl transition-all duration-200 ${vurgu ? 'ring-2 ring-cyan-300/70 brightness-110' : 'opacity-85 group-hover:opacity-100'}`} />
                  )}
                </div>
                <span className={`text-[11px] font-medium transition-colors ${vurgu ? 'text-amber-300 font-semibold' : 'text-slate-400'}`}>{ayAdi(p.ay)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className={`xl:col-span-5 ${PANEL} p-5 flex flex-col justify-between gap-5`}>
        <div>
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">Paket sağlığı ve dağılım</h2>
              <p className="text-xs text-slate-400 mt-0.5">Gelir payı ve son 90 günlük tutundurma</p>
            </div>
            <span className="text-xs font-mono-num text-amber-300 font-semibold">{tlKisa(d.kpi.mrr)}</span>
          </div>
          <div className="space-y-3">
            {YORUNGE_SIRASI.map((ad) => {
              const y = (d.yorunge as any[]).find((p) => p.paket === ad);
              const o = (d.paketler as any[]).find((p) => p.paket === ad);
              if (!y) return null;
              const g = PAKET_GORUNUM[ad];
              const oran = ad === 'Ücretsiz' ? Math.round((100 * y.abone) / toplamAbone) : Math.round((100 * y.mrr) / toplamUcretliMrr);
              const secili = seciliAd === ad;
              return (
                <button key={ad} type="button" onClick={() => paketSec(secili ? null : y.paket_id)}
                        className={`w-full text-left p-2 rounded-xl transition-colors cursor-pointer ${secili ? 'bg-white/[0.07]' : 'hover:bg-white/[0.035]'}`}>
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                      <span className="font-semibold text-slate-100">{ad}</span>
                      <span className="text-slate-400 font-mono-num truncate">{formatTurkishInt(y.abone)} abone{o?.tutundurma != null && ` · ${yuzde(o.tutundurma)} tutundurma`}</span>
                    </div>
                    <span className="font-mono-num font-semibold text-slate-200 shrink-0">{ad === 'Ücretsiz' ? `%${oran} pay` : tlKisa(y.mrr)}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${Math.max(3, oran)}%` }} transition={{ duration: 0.45, ease: 'easeOut' }}
                                className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${g.gradientFrom}, ${g.gradientTo})` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-white/[0.07]">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-300">Son abonelik hareketleri</h3>
            <span className="text-[11px] text-slate-500">SQL Server'dan canlı</span>
          </div>
          <div className="space-y-2">
            {(d.hareketler as any[]).slice(0, 4).map((h, i) => (
              <div key={i} className="flex items-center justify-between gap-2.5 py-1.5 px-2.5 rounded-lg bg-white/[0.025] hover:bg-white/[0.05] transition-colors text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: paketRengi(h.paket) }} />
                  <p className="text-slate-100 font-medium truncate">
                    {h.kullanici} <span className="text-slate-400 font-normal">· {HAREKET_YAZI[h.tur]?.(h)} · {gorece(h.tarih, veriSonu)}</span>
                  </p>
                </div>
                <span className={`font-mono-num font-semibold shrink-0 ${h.tutar < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                  {h.tutar < 0 ? '−' : '+'}{tl(Math.abs(h.tutar), false)}{h.odeme_periyodu === 'yillik' && h.tur === 'yeni' ? '' : '/ay'}
                </span>
              </div>
            ))}
            {!(d.hareketler as any[]).length && <p className="text-xs text-slate-500">Bu filtrelerle hareket yok.</p>}
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================ DERİN ANALİZ GRAFİKLERİ
function YatayCubuk({ satirlar, renk, deger, etiket, bicim = formatTurkishInt }: { satirlar: any[]; renk: string | ((r: any) => string); deger: (r: any) => number; etiket: (r: any) => string; bicim?: (n: number) => string }) {
  const max = Math.max(1, ...satirlar.map(deger));
  return (
    <div className="space-y-2">
      {satirlar.map((r, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3 text-xs">
          <span className="text-slate-300 truncate" title={etiket(r)}>{etiket(r)}</span>
          <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <motion.div initial={{ width: 0 }} animate={{ width: `${(100 * deger(r)) / max}%` }} transition={{ duration: 0.5, delay: i * 0.03 }}
                        className="h-full rounded-full" style={{ background: typeof renk === 'function' ? renk(r) : renk }} />
          </div>
          <span className="font-mono-num text-slate-200 text-right min-w-[3.5rem]">{bicim(deger(r))}</span>
        </div>
      ))}
    </div>
  );
}

function Analizler({ d }: { d: Dash }) {
  const turRenk: Record<string, string> = { metin: '#FB923C', kod: '#A78BFA', gorsel: '#22D3EE', ses: '#34D399' };
  const kayit = d.kayit_iptal as { ay: string; yeni: number; iptal: number }[];
  const maxKayit = Math.max(1, ...kayit.map((k) => Math.max(k.yeni, k.iptal)));
  const kohort = d.kohort as { kohort: string; boyut: number; oranlar: Record<string, number> }[];
  const tum = kohort.flatMap((k) => Object.values(k.oranlar));
  const enAz = Math.min(...tum), enCok = Math.max(...tum);
  const renk = (y: number) => {
    const t = enCok === enAz ? 1 : (y - enAz) / (enCok - enAz);
    const k = (a: number, b: number) => Math.round(a + (b - a) * t);
    return `rgb(${k(46, 251)}, ${k(36, 191)}, ${k(84, 36)})`;
  };
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className={`xl:col-span-7 ${PANEL} p-5`}>
        <h2 className="font-display text-lg font-semibold text-white">Yeni kayıt ve iptal</h2>
        <p className="text-xs text-slate-400 mt-0.5 mb-4">Seçili dönemde aylık yeni kullanıcı ve ücretli abonelik iptali</p>
        <div className="flex items-end gap-[3px] h-[150px]">
          {kayit.map((k) => (
            <div key={k.ay} className="flex-1 flex items-end justify-center gap-[2px] h-full group relative" title={`${ayAdi(k.ay, true)}: ${k.yeni} yeni, ${k.iptal} iptal`}>
              <div className="w-1/2 max-w-[10px] rounded-t bg-gradient-to-t from-cyan-600 to-cyan-300 opacity-85 group-hover:opacity-100" style={{ height: `${(100 * k.yeni) / maxKayit}%` }} />
              <div className="w-1/2 max-w-[10px] rounded-t bg-gradient-to-t from-rose-600 to-rose-300 opacity-85 group-hover:opacity-100" style={{ height: `${Math.max(0.5, (100 * k.iptal) / maxKayit)}%` }} />
            </div>
          ))}
        </div>
        <div className="flex justify-between text-[10.5px] text-slate-500 mt-2 font-mono-num">
          <span>{kayit[0] && ayAdi(kayit[0].ay, true)}</span>
          <span className="flex gap-3"><span className="text-cyan-300">■ Yeni kullanıcı</span><span className="text-rose-300">■ İptal</span></span>
          <span>{kayit.length > 0 && ayAdi(kayit[kayit.length - 1].ay, true)}</span>
        </div>
      </section>

      <section className={`xl:col-span-5 ${PANEL} p-5`}>
        <h2 className="font-display text-lg font-semibold text-white">Neden ayrılıyorlar?</h2>
        <p className="text-xs text-slate-400 mt-0.5 mb-4">Seçili dönemdeki iptallerin nedenleri</p>
        <YatayCubuk satirlar={d.iptal_nedenleri} renk="linear-gradient(90deg, #FB7185, #E11D48)" deger={(r) => r.sayi} etiket={(r) => r.neden} />
      </section>

      <section className={`xl:col-span-5 ${PANEL} p-5`}>
        <h2 className="font-display text-lg font-semibold text-white">Modellere göre kullanım</h2>
        <p className="text-xs text-slate-400 mt-0.5 mb-4">Milyon token · renk model türünü gösterir (metin, kod, görsel, ses)</p>
        <YatayCubuk satirlar={d.model} renk={(r) => turRenk[r.tur]} deger={(r) => r.milyon_token} etiket={(r) => r.model}
                    bicim={(n) => n.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} />
      </section>

      <section className={`xl:col-span-7 ${PANEL} p-5`}>
        <h2 className="font-display text-lg font-semibold text-white">Ülkelere göre aktif aboneler</h2>
        <p className="text-xs text-slate-400 mt-0.5 mb-4">Ücretli (turuncu) ve ücretsiz (mor) aktif abonelikler</p>
        <div className="space-y-2">
          {(d.ulke as any[]).map((u) => {
            const max = Math.max(1, ...(d.ulke as any[]).map((x) => x.ucretli + x.ucretsiz));
            return (
              <div key={u.ulke} className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3 text-xs">
                <span className="text-slate-300 truncate">{u.ulke}</span>
                <div className="h-2.5 rounded-full bg-white/[0.06] overflow-hidden flex">
                  <div className="h-full bg-gradient-to-r from-amber-300 to-orange-500" style={{ width: `${(100 * u.ucretli) / max}%` }} />
                  <div className="h-full bg-violet-500/60" style={{ width: `${(100 * u.ucretsiz) / max}%` }} />
                </div>
                <span className="font-mono-num text-slate-200 text-right min-w-[5.5rem]">{formatTurkishInt(u.ucretli)} / {formatTurkishInt(u.ucretsiz)}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className={`xl:col-span-12 ${PANEL} p-5`}>
        <h2 className="font-display text-lg font-semibold text-white">Kayıttan sonra kullanmaya devam edenler</h2>
        <p className="text-xs text-slate-400 mt-0.5 mb-4">Kayıt ayına göre sonraki aylarda uygulamayı kullananların yüzdesi (kohort ısı haritası)</p>
        {kohort.length ? (
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-[3px] text-xs">
              <thead>
                <tr className="text-slate-500">
                  <th className="text-left font-medium px-2">Kayıt ayı</th><th className="text-right font-medium px-2">Kişi</th>
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => <th key={i} className="font-medium">{i === 0 ? 'İlk ay' : `${i}. ay`}</th>)}
                </tr>
              </thead>
              <tbody>
                {kohort.map((k) => (
                  <tr key={k.kohort}>
                    <td className="px-2 text-slate-300 whitespace-nowrap">{ayAdi(k.kohort, true)}</td>
                    <td className="px-2 text-right font-mono-num text-slate-400">{formatTurkishInt(k.boyut)}</td>
                    {[0, 1, 2, 3, 4, 5, 6].map((i) => {
                      const y = k.oranlar[i];
                      return (
                        <td key={i} className="h-7 rounded-md text-center font-mono-num"
                            style={y === undefined ? undefined : { background: renk(y), color: (y - enAz) / ((enCok - enAz) || 1) > 0.55 ? '#1B0904' : '#F8FAFC' }}>
                          {y ?? ''}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-xs text-slate-500">Bu filtrelerle kayıt yok.</p>}
      </section>
    </div>
  );
}

// ============================================================================ SAYFA
export default function Genel({
  filtre, setFiltre, secenekler, git,
}: { filtre: PanelFiltre; setFiltre: (f: PanelFiltre) => void; secenekler: any; git: (s: NavSection) => void }) {
  const veriSonu: string = secenekler.veri_araligi?.son ?? new Date().toISOString().slice(0, 10);
  const [taslak, setTaslak] = useState(filtre);
  useEffect(() => setTaslak(filtre), [filtre]);
  const { veri: d, hata, yukleniyor, yenile } = useVeri<Dash>('/api/dashboard', { ...filtre });
  const onAyarlar = useMemo(() => {
    const geri = (gun: number) => new Date(new Date(veriSonu).getTime() - gun * 86400000).toISOString().slice(0, 10);
    return [
      { id: 'all', ad: 'Tüm dönem', bas: '2025-01-01', bit: veriSonu },
      { id: 'quarter', ad: 'Son çeyrek', bas: geri(90), bit: veriSonu },
      { id: 'month30', ad: 'Son 30 gün', bas: geri(29), bit: veriSonu },
    ];
  }, [veriSonu]);
  const aktifOnAyar = onAyarlar.find((o) => o.bas === filtre.bas && o.bit === filtre.bit)?.id;
  const paketSec = (id: number | null) => setFiltre({ ...filtre, paket: id });
  const seciliAd = secenekler.paketler.find((p: any) => p.paket_id === filtre.paket)?.ad ?? null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[34px] font-bold text-white tracking-tight">Genel bakış</h1>
          <p className="text-sm text-slate-300/85 mt-1 max-w-2xl">
            Abonelerin paketlere dağılımı, gelir ve kullanım. Filtreler tüm sayıları, yörüngeleri ve grafikleri birlikte günceller.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#120E24]/90 border border-white/[0.09]">
          {onAyarlar.map((o) => (
            <button key={o.id} type="button" onClick={() => setFiltre({ ...filtre, bas: o.bas, bit: o.bit })}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                      aktifOnAyar === o.id ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-semibold shadow-sm' : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                    }`}>
              {o.ad}
            </button>
          ))}
        </div>
      </header>

      <section aria-label="Panel filtreleri" className="rounded-2xl bg-[#120E24]/85 border border-white/[0.09] p-4">
        <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setFiltre(taslak); }}>
          <label className="flex flex-col gap-1.5 min-w-[145px] flex-1 sm:flex-initial">
            <span className="text-[11.5px] font-medium text-slate-400">Başlangıç</span>
            <input type="date" value={taslak.bas} max={veriSonu} onChange={(e) => setTaslak({ ...taslak, bas: e.target.value })} className={`${GIRIS} font-mono-num`} />
          </label>
          <label className="flex flex-col gap-1.5 min-w-[145px] flex-1 sm:flex-initial">
            <span className="text-[11.5px] font-medium text-slate-400">Bitiş</span>
            <input type="date" value={taslak.bit} max={veriSonu} onChange={(e) => setTaslak({ ...taslak, bit: e.target.value })} className={`${GIRIS} font-mono-num`} />
          </label>
          <label className="flex flex-col gap-1.5 min-w-[135px] flex-1 sm:flex-initial">
            <span className="text-[11.5px] font-medium text-slate-400">Paket</span>
            <select value={taslak.paket ?? ''} onChange={(e) => setTaslak({ ...taslak, paket: e.target.value ? Number(e.target.value) : null })} className={GIRIS}>
              <option value="">Tümü</option>
              {secenekler.paketler.map((p: any) => <option key={p.paket_id} value={p.paket_id}>{p.ad}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 min-w-[165px] flex-1 sm:flex-initial">
            <span className="text-[11.5px] font-medium text-slate-400">Ülke</span>
            <select value={taslak.ulke ?? ''} onChange={(e) => setTaslak({ ...taslak, ulke: e.target.value ? Number(e.target.value) : null })} className={GIRIS}>
              <option value="">Tümü</option>
              {secenekler.ulkeler.map((u: any) => <option key={u.ulke_id} value={u.ulke_id}>{u.ad}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-2 pt-1">
            <Dugme tur="ana" type="submit">Uygula</Dugme>
            <Dugme tur="metin" onClick={() => setFiltre({ bas: '2025-01-01', bit: veriSonu, paket: null, ulke: null })}>Sıfırla</Dugme>
          </div>
        </form>
      </section>

      {hata ? <HataKutusu hata={hata} tekrar={yenile} /> : !d ? <Yukleniyor /> : (
        <div className={`space-y-6 transition-opacity ${yukleniyor ? 'opacity-60' : ''}`}>
          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            <div className="xl:col-span-6 rounded-2xl bg-[#120E24]/70 border border-white/[0.08] p-4 sm:p-5 flex flex-col justify-center">
              <SolarOrbitViz
                paketler={(d.yorunge as any[]).map((y) => ({ ...y, ...((d.paketler as any[]).find((p) => p.paket_id === y.paket_id) ?? {}), abone: y.abone }))}
                seciliPaket={filtre.paket} paketSec={paketSec} toplamMrr={d.kpi.mrr}
                toplamAbone={(d.yorunge as any[]).reduce((t, y) => t + y.abone, 0)}
              />
            </div>
            <div className="xl:col-span-6"><KpiGrid d={d} git={git} /></div>
          </section>
          <RevenueAnalytics d={d} seciliAd={seciliAd} paketSec={paketSec} veriSonu={veriSonu} />
          <Analizler d={d} />
        </div>
      )}
    </div>
  );
}
