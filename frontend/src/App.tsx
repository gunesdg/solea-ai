// Ana uygulama kabuğu: yüklenen tasarımdaki yan menü, arka plan ışıkları ve sayfa geçişleri.
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CreditCard, Database, Download, Layers, Menu, MessageSquare, Package, Sun, Users, X } from 'lucide-react';
import { BildirimSaglayici, HataKutusu, Yukleniyor, useVeri } from './ui';
import Genel from './views/Genel';
import Kullanicilar from './views/Kullanicilar';
import KullaniciDetay from './views/KullaniciDetay';
import Abonelikler from './views/Abonelikler';
import Odemeler from './views/Odemeler';
import Paketler from './views/Paketler';
import Destek from './views/Destek';
import Sorgular from './views/Sorgular';
import VeriAktarimi from './views/VeriAktarimi';

export type NavSection = 'overview' | 'users' | 'subscriptions' | 'payments' | 'packages' | 'tickets' | 'sql' | 'export';
export interface PanelFiltre { bas: string; bit: string; paket: number | null; ulke: number | null }

interface NavItemConfig { id: NavSection; label: string; icon: typeof Sun; accent: string; yol: string }
const PRIMARY_NAV: NavItemConfig[] = [
  { id: 'overview', label: 'Genel bakış', icon: Sun, accent: '#FBBF24', yol: '' },
  { id: 'users', label: 'Kullanıcılar', icon: Users, accent: '#22D3EE', yol: 'kullanicilar' },
  { id: 'subscriptions', label: 'Abonelikler', icon: Layers, accent: '#FB7185', yol: 'abonelikler' },
  { id: 'payments', label: 'Ödemeler', icon: CreditCard, accent: '#34D399', yol: 'odemeler' },
  { id: 'packages', label: 'Paketler', icon: Package, accent: '#A78BFA', yol: 'paketler' },
  { id: 'tickets', label: 'Destek talepleri', icon: MessageSquare, accent: '#38BDF8', yol: 'destek' },
];
const DATA_NAV: NavItemConfig[] = [
  { id: 'sql', label: 'SQL sorguları', icon: Database, accent: '#F59E0B', yol: 'sorgular' },
  { id: 'export', label: 'Veri aktarımı', icon: Download, accent: '#22D3EE', yol: 'veri' },
];
const TUM_NAV = [...PRIMARY_NAV, ...DATA_NAV];

/** Adres çubuğundaki #/kullanicilar/12 gibi bölümü okur (sayfa yenilense de aynı ekran açılır) */
function adresiOku(): { bolum: NavSection; kullanici: number | null } {
  const [yol, id] = window.location.hash.replace(/^#\/?/, '').split('/');
  const nav = TUM_NAV.find((n) => n.yol === yol) ?? PRIMARY_NAV[0];
  return { bolum: nav.id, kullanici: nav.id === 'users' && id ? Number(id) : null };
}

export default function App() {
  const [adres, setAdres] = useState(adresiOku);
  const [mobilMenu, setMobilMenu] = useState(false);
  const [filtre, setFiltre] = useState<PanelFiltre | null>(null);
  const [yenileSayac, setYenileSayac] = useState(0);
  const { veri: secenekler, hata, yenile } = useVeri<any>('/api/secenekler', { s: yenileSayac });

  useEffect(() => {
    const dinle = () => setAdres(adresiOku());
    window.addEventListener('hashchange', dinle);
    return () => window.removeEventListener('hashchange', dinle);
  }, []);
  useEffect(() => {
    if (secenekler && !filtre) {
      setFiltre({ bas: '2025-01-01', bit: secenekler.veri_araligi?.son ?? new Date().toISOString().slice(0, 10), paket: null, ulke: null });
    }
  }, [secenekler, filtre]);

  const git = useCallback((bolum: NavSection, kullanici?: number) => {
    const nav = TUM_NAV.find((n) => n.id === bolum)!;
    window.location.hash = `/${nav.yol}${kullanici ? `/${kullanici}` : ''}`;
    setMobilMenu(false);
    window.scrollTo({ top: 0 });
  }, []);
  const kullaniciAc = useCallback((id: number) => git('users', id), [git]);
  const veriDegisti = useCallback(() => setYenileSayac((s) => s + 1), []);

  const navDugmesi = (item: NavItemConfig) => {
    const Icon = item.icon;
    const aktif = adres.bolum === item.id;
    return (
      <button key={item.id} type="button" onClick={() => git(item.id)} aria-current={aktif ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
                aktif ? 'bg-white/[0.08] text-white border border-white/[0.12]' : 'text-slate-400 border border-transparent hover:text-slate-100 hover:bg-white/[0.04]'
              }`}>
        <Icon className="w-4 h-4 shrink-0" style={{ color: aktif ? item.accent : '#94A3B8' }} />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  const icerik = () => {
    if (hata) return <HataKutusu hata={hata} tekrar={yenile} />;
    if (!secenekler || !filtre) return <Yukleniyor />;
    const ortak = { secenekler, kullaniciAc, veriDegisti, surum: yenileSayac, paket: filtre.paket, paketSec: (p: number | null) => setFiltre({ ...filtre, paket: p }) };
    switch (adres.bolum) {
      case 'overview': return <Genel filtre={filtre} setFiltre={setFiltre} secenekler={secenekler} git={git} />;
      case 'users': return <Kullanicilar {...ortak} />;
      case 'subscriptions': return <Abonelikler {...ortak} />;
      case 'payments': return <Odemeler {...ortak} />;
      case 'packages': return <Paketler {...ortak} yorungedeGoster={(p) => { setFiltre({ ...filtre, paket: p }); git('overview'); }} />;
      case 'tickets': return <Destek {...ortak} />;
      case 'sql': return <Sorgular />;
      case 'export': return <VeriAktarimi secenekler={secenekler} />;
    }
  };

  return (
    <BildirimSaglayici>
      <div className="solea-root min-h-screen bg-[#080613] text-slate-100 flex flex-col lg:flex-row relative overflow-x-hidden">
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          <div className="animate-aurora absolute -top-28 right-[-8%] w-[560px] h-[560px] rounded-full blur-[130px] opacity-30"
               style={{ background: 'radial-gradient(circle, rgba(251,146,60,0.45) 0%, rgba(244,63,94,0.22) 45%, transparent 72%)' }} />
          <div className="animate-aurora absolute bottom-[-16%] left-[18%] w-[480px] h-[480px] rounded-full blur-[140px] opacity-25"
               style={{ background: 'radial-gradient(circle, rgba(34,211,238,0.32) 0%, rgba(139,92,246,0.22) 55%, transparent 75%)' }} />
        </div>

        <div className="lg:hidden relative z-30 flex items-center justify-between px-4 py-3 bg-[#0C091B]/95 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-300 via-orange-500 to-rose-500 flex items-center justify-center shadow-sm">
              <Sun className="w-4 h-4 text-slate-950" />
            </div>
            <div>
              <span className="font-display font-bold text-base text-white block leading-none">Solea</span>
              <span className="text-[11px] text-slate-400">Abonelik yönetimi</span>
            </div>
          </div>
          <button type="button" onClick={() => setMobilMenu((m) => !m)} className="p-2 rounded-lg bg-white/[0.05] border border-white/10 text-slate-200" aria-label="Menüyü aç veya kapat">
            {mobilMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <aside className={`${mobilMenu ? 'flex' : 'hidden'} lg:flex flex-col justify-between w-full lg:w-[252px] shrink-0 bg-[#0C091B]/95 border-b lg:border-b-0 lg:border-r border-white/[0.08] px-4 py-6 relative z-20 lg:sticky lg:top-0 lg:h-screen`}>
          <div className="space-y-6">
            <button type="button" onClick={() => git('overview')} className="hidden lg:flex items-center gap-3 px-2 text-left cursor-pointer group">
              <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
                <div className="absolute inset-0 rounded-full border border-dashed border-amber-400/50 animate-orbit-fast" />
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-200 via-orange-400 to-rose-500 shadow-[0_0_18px_rgba(251,146,60,0.65)] group-hover:scale-105 transition-transform" />
              </div>
              <div>
                <span className="font-display text-lg font-bold text-white tracking-tight block leading-tight">Solea</span>
                <span className="text-[11.5px] text-slate-400 block">Abonelik yönetimi</span>
              </div>
            </button>
            <nav className="space-y-1" aria-label="Ana menü">{PRIMARY_NAV.map(navDugmesi)}</nav>
            <div className="border-t border-white/[0.08] pt-4 space-y-1">{DATA_NAV.map(navDugmesi)}</div>
          </div>
          <div className="mt-8 pt-4 border-t border-white/[0.07] px-2 text-[11px] leading-relaxed text-slate-500">
            <p className="text-slate-400">Veriler SQL Server'dan canlı okunur.</p>
            <p className="mt-0.5">Ece Güneş Dağ · Veritabanı Yönetim Sistemleri</p>
          </div>
        </aside>

        <main className="flex-1 min-w-0 relative z-10 px-4 sm:px-7 lg:px-9 py-6 lg:py-7">
          <div className="max-w-[1260px] mx-auto">
            <AnimatePresence mode="wait">
              <motion.div key={adres.bolum} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="space-y-6">
                {icerik()}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        {secenekler && adres.kullanici && (
          <KullaniciDetay id={adres.kullanici} secenekler={secenekler} kapat={() => git('users')} veriDegisti={veriDegisti} />
        )}
      </div>
    </BildirimSaglayici>
  );
}
