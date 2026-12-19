// Tüm ekranlarda ortak kullanılan, yüklenen tasarımın diliyle yazılmış bileşenler
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, Check, ChevronLeft, ChevronRight, Loader2, X } from 'lucide-react';
import { api, ApiHatasi } from './api';
import { DURUM_ADI, DURUM_RENK } from './bicim';
import { PAKET_GORUNUM, paketRengi } from './paketler';

export const PANEL = 'rounded-2xl bg-[#120E24]/85 border border-white/[0.08]';
export const GIRIS =
  'px-3 py-2 rounded-xl bg-[#0A0716] border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/70';

// ---------------------------------------------------------------- düğmeler
type DugmeTuru = 'ana' | 'ikincil' | 'tehlike' | 'metin' | 'vurgu';
const DUGME: Record<DugmeTuru, string> = {
  ana: 'text-slate-950 font-semibold bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 hover:brightness-105 shadow-[0_6px_20px_-6px_rgba(251,191,36,0.65)]',
  ikincil: 'text-slate-200 bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:text-white',
  tehlike: 'text-rose-200 bg-rose-500/10 border border-rose-400/30 hover:bg-rose-500/20',
  metin: 'text-slate-300 hover:text-white hover:bg-white/[0.06]',
  vurgu: 'text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25',
};

export function Dugme({
  tur = 'ikincil', kucuk = false, className = '', children, ...props
}: { tur?: DugmeTuru; kucuk?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
        kucuk ? 'px-2.5 py-1 text-[11.5px]' : 'px-4 py-2 text-xs'
      } ${DUGME[tur]} ${className}`}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- sayfa başlığı
export function SayfaBasligi({ baslik, aciklama, children }: { baslik: string; aciklama?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">{baslik}</h1>
        {aciklama && <p className="text-sm text-slate-400 mt-1 max-w-2xl">{aciklama}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- form alanları
export function Alan({ etiket, children, className = '' }: { etiket: string; children: ReactNode; className?: string }) {
  return (
    <label className={`flex flex-col gap-1.5 min-w-0 ${className}`}>
      <span className="text-[11.5px] font-medium text-slate-400">{etiket}</span>
      {children}
    </label>
  );
}

export function Secim({
  deger, degistir, secenekler, bos = 'Tümü', className = '',
}: {
  deger: string | number | null | undefined;
  degistir: (v: string) => void;
  secenekler: [string | number, string][];
  bos?: string | null;
  className?: string;
}) {
  return (
    <select value={deger ?? ''} onChange={(e) => degistir(e.target.value)} className={`${GIRIS} ${className}`}>
      {bos !== null && <option value="">{bos}</option>}
      {secenekler.map(([v, y]) => (
        <option key={v} value={v}>{y}</option>
      ))}
    </select>
  );
}

// ---------------------------------------------------------------- etiketler
export function Durum({ d, ek }: { d: string; ek?: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${DURUM_RENK[d] ?? 'text-slate-300'}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {DURUM_ADI[d] ?? d}
      {ek && <span className="text-slate-400">· {ek}</span>}
    </span>
  );
}

export function PaketYazi({ ad, className = '' }: { ad?: string | null; className?: string }) {
  if (!ad) return <span className="text-xs text-slate-500">Aboneliği yok</span>;
  return <span className={`font-semibold text-xs ${className}`} style={{ color: paketRengi(ad) }}>{ad}</span>;
}

/** Tasarımdaki paket filtre düğmeleri ("Tümü", "Ekip", "Pro" ...) */
export function PaketCipleri({
  paketler, secili, sec,
}: { paketler: { paket_id: number; ad: string }[]; secili: number | null; sec: (id: number | null) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        onClick={() => sec(null)}
        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          secili === null ? 'bg-amber-400 text-slate-950 font-semibold' : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
        }`}
      >
        Tümü
      </button>
      {paketler.map((p) => (
        <button
          key={p.paket_id}
          type="button"
          onClick={() => sec(secili === p.paket_id ? null : p.paket_id)}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
            secili === p.paket_id ? 'text-slate-950 font-semibold' : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
          }`}
          style={secili === p.paket_id ? { backgroundColor: paketRengi(p.ad) } : undefined}
        >
          {p.ad}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- tablo yardımcıları
export const TH = 'py-3 px-4 font-medium whitespace-nowrap';
export const TD = 'py-3 px-4';

export function Sayfalama({
  sayfa, son, toplam, degistir,
}: { sayfa: number; son: number; toplam: number; degistir: (s: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
      <span className="font-mono-num">
        {toplam.toLocaleString('tr-TR')} kayıt · sayfa {sayfa} / {son}
      </span>
      <div className="flex gap-1.5">
        <Dugme kucuk disabled={sayfa <= 1} onClick={() => degistir(sayfa - 1)}>
          <ChevronLeft className="w-3.5 h-3.5" /> Önceki
        </Dugme>
        <Dugme kucuk disabled={sayfa >= son} onClick={() => degistir(sayfa + 1)}>
          Sonraki <ChevronRight className="w-3.5 h-3.5" />
        </Dugme>
      </div>
    </div>
  );
}

export function Bos({ baslik, aciklama, children }: { baslik: string; aciklama?: string; children?: ReactNode }) {
  return (
    <div className="p-10 text-center">
      <p className="text-sm text-slate-200 font-medium">{baslik}</p>
      {aciklama && <p className="text-xs text-slate-400 mt-1">{aciklama}</p>}
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

export function Yukleniyor({ yazi = 'Veriler SQL Server’dan okunuyor…' }: { yazi?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
      <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
      {yazi}
    </div>
  );
}

export function HataKutusu({ hata, tekrar }: { hata: ApiHatasi | Error; tekrar?: () => void }) {
  return (
    <div className="rounded-2xl border border-rose-400/30 bg-rose-500/10 p-5 text-sm text-rose-100">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="font-semibold">Veriler alınamadı</p>
          <pre className="mt-1 whitespace-pre-wrap font-mono-num text-xs text-rose-100/90">{hata.message}</pre>
          {(hata as ApiHatasi).baglanti && (
            <p className="mt-2 text-xs text-rose-100/80">
              SSMS'teki "Server name" değerini PowerShell'de <code>$env:SOLEA_SQL_SERVER="..."</code> ile verip
              uygulamayı aynı pencerede yeniden başlatın.
            </p>
          )}
          {tekrar && <Dugme kucuk tur="tehlike" className="mt-3" onClick={tekrar}>Tekrar dene</Dugme>}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- veri yükleme kancası
export function useVeri<T = any>(yol: string | null, params?: Record<string, unknown>) {
  const [veri, setVeri] = useState<T | null>(null);
  const [hata, setHata] = useState<ApiHatasi | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const anahtar = JSON.stringify(params ?? {});
  const sayac = useRef(0);

  const yukle = useCallback(() => {
    if (!yol) return;
    const no = ++sayac.current;
    setYukleniyor(true);
    api
      .get<T>(yol, params)
      .then((v) => { if (no === sayac.current) { setVeri(v); setHata(null); } })
      .catch((e) => { if (no === sayac.current) setHata(e); })
      .finally(() => { if (no === sayac.current) setYukleniyor(false); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yol, anahtar]);

  useEffect(() => { yukle(); }, [yukle]);
  return { veri, hata, yukleniyor, yenile: yukle };
}

// ---------------------------------------------------------------- pencere (modal)
export function Pencere({
  acik, kapat, baslik, aciklama, children, genis = false,
}: { acik: boolean; kapat: () => void; baslik: string; aciklama?: string; children: ReactNode; genis?: boolean }) {
  useEffect(() => {
    if (!acik) return;
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && kapat();
    window.addEventListener('keydown', tus);
    return () => window.removeEventListener('keydown', tus);
  }, [acik, kapat]);
  return (
    <AnimatePresence>
      {acik && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#05030c]/70 backdrop-blur-sm"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && kapat()}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-label={baslik}
            initial={{ opacity: 0, y: 10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className={`w-full ${genis ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto rounded-2xl bg-[#120E24] border border-white/[0.12] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] p-6`}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display text-xl font-bold text-white">{baslik}</h3>
                {aciklama && <p className="text-xs text-slate-400 mt-1">{aciklama}</p>}
              </div>
              <button type="button" onClick={kapat} aria-label="Kapat" className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------- bildirim ve onay
interface Bildirim { id: number; mesaj: string; hata: boolean }
interface BildirimBaglami {
  bildir: (mesaj: string, hata?: boolean) => void;
  onayla: (mesaj: string, dugme?: string) => Promise<boolean>;
  /** API çağrısını yapar, sonucu bildirir; başarılıysa true döner */
  islem: (cagri: () => Promise<{ mesaj?: string }>) => Promise<boolean>;
}
const Baglam = createContext<BildirimBaglami | null>(null);
export const useBildirim = () => useContext(Baglam)!;

export function BildirimSaglayici({ children }: { children: ReactNode }) {
  const [liste, setListe] = useState<Bildirim[]>([]);
  const [onay, setOnay] = useState<{ mesaj: string; dugme: string; coz: (v: boolean) => void } | null>(null);

  const bildir = useCallback((mesaj: string, hata = false) => {
    const id = Date.now() + Math.random();
    setListe((l) => [...l, { id, mesaj, hata }]);
    setTimeout(() => setListe((l) => l.filter((b) => b.id !== id)), hata ? 9000 : 4500);
  }, []);
  const onayla = useCallback(
    (mesaj: string, dugme = 'Sil') => new Promise<boolean>((coz) => setOnay({ mesaj, dugme, coz })),
    [],
  );
  const islem = useCallback(
    async (cagri: () => Promise<{ mesaj?: string }>) => {
      try {
        const sonuc = await cagri();
        if (sonuc?.mesaj) bildir(sonuc.mesaj);
        return true;
      } catch (e: any) {
        bildir(e.message, true);
        return false;
      }
    },
    [bildir],
  );
  const kapatOnay = (v: boolean) => { onay?.coz(v); setOnay(null); };

  return (
    <Baglam.Provider value={{ bildir, onayla, islem }}>
      {children}
      <div className="fixed top-4 right-4 z-[60] grid gap-2.5 w-[min(380px,calc(100vw-32px))]" aria-live="polite">
        <AnimatePresence>
          {liste.map((b) => (
            <motion.div
              key={b.id}
              role={b.hata ? 'alert' : 'status'}
              initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }}
              className={`flex items-start gap-3 px-4 py-3 rounded-xl bg-[#1A1433] border text-sm shadow-[0_16px_40px_-12px_rgba(0,0,0,0.7)] ${
                b.hata ? 'border-rose-400/40' : 'border-emerald-400/30'
              }`}
            >
              {b.hata ? <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" /> : <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />}
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">{b.hata ? 'İşlem yapılamadı' : 'Tamamlandı'}</p>
                <p className="text-slate-100">{b.mesaj}</p>
              </div>
              <button type="button" aria-label="Kapat" className="ml-auto text-slate-500 hover:text-white cursor-pointer" onClick={() => setListe((l) => l.filter((x) => x.id !== b.id))}>
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <Pencere acik={!!onay} kapat={() => kapatOnay(false)} baslik="Emin misiniz?">
        <p className="text-sm text-slate-300">{onay?.mesaj}</p>
        <div className="flex justify-end gap-2 mt-6">
          <Dugme onClick={() => kapatOnay(false)}>Vazgeç</Dugme>
          <Dugme tur="tehlike" onClick={() => kapatOnay(true)}>{onay?.dugme}</Dugme>
        </div>
      </Pencere>
    </Baglam.Provider>
  );
}

export function FormAltligi({ vazgec, gonder, bekliyor, tehlike = false }: { vazgec: () => void; gonder: string; bekliyor?: boolean; tehlike?: boolean }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Dugme onClick={vazgec}>Vazgeç</Dugme>
      <Dugme tur={tehlike ? 'tehlike' : 'ana'} type="submit" disabled={bekliyor}>
        {bekliyor && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
        {gonder}
      </Dugme>
    </div>
  );
}

export const paketGorunum = (ad: string) => PAKET_GORUNUM[ad];
