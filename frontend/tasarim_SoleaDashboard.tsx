/**
 * Solea AI — Abonelik Yönetimi (Tek Dosya Arayüz Paketi)
 *
 * Gereksinimler:
 *   npm install lucide-react motion
 *   Tailwind CSS v4 (veya v3)
 *
 * Önerilen Google Fontlar (index.html <head> içine ekleyin):
 *   Bricolage Grotesque, Plus Jakarta Sans, JetBrains Mono
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CreditCard,
  Database,
  Download,
  Layers,
  Menu,
  MessageSquare,
  Minus,
  Package,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sun,
  Users,
  X,
} from 'lucide-react';

// ============================================================================
// 1. STİL VE ANİMASYON TANIMLARI
// ============================================================================

const SOLEA_ANIMATION_CSS = `
  .solea-root {
    font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
  }
  .solea-root h1,
  .solea-root h2,
  .solea-root h3,
  .solea-root .font-display {
    font-family: 'Bricolage Grotesque', system-ui, sans-serif;
  }
  .solea-root .font-mono-num {
    font-family: 'JetBrains Mono', ui-monospace, monospace;
    font-variant-numeric: tabular-nums;
  }
  @keyframes solea-orbit-cw {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  @keyframes solea-orbit-ccw {
    from { transform: rotate(360deg); }
    to { transform: rotate(0deg); }
  }
  @keyframes solea-solar-breathe {
    0%, 100% { transform: scale(1); opacity: 0.72; }
    50% { transform: scale(1.07); opacity: 0.96; }
  }
  @keyframes solea-aurora-drift {
    0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
    50% { transform: translate3d(18px, -12px, 0) scale(1.06); }
  }
  .animate-orbit-slow { animation: solea-orbit-cw 95s linear infinite; }
  .animate-orbit-mid { animation: solea-orbit-ccw 68s linear infinite; }
  .animate-orbit-fast { animation: solea-orbit-cw 48s linear infinite; }
  .animate-orbit-inner { animation: solea-orbit-ccw 34s linear infinite; }
  .orbit-paused { animation-play-state: paused; }
  .animate-solar-breathe { animation: solea-solar-breathe 5.5s ease-in-out infinite; }
  .animate-aurora { animation: solea-aurora-drift 14s ease-in-out infinite; }
  @media (prefers-reduced-motion: reduce) {
    .animate-orbit-slow,
    .animate-orbit-mid,
    .animate-orbit-fast,
    .animate-orbit-inner,
    .animate-solar-breathe,
    .animate-aurora {
      animation: none !important;
    }
  }
`;

// ============================================================================
// 2. VERİ MODELLERİ VE HESAPLAMA YARDIMCILARI
// ============================================================================

export type PackageId = 'all' | 'ekip' | 'pro' | 'plus' | 'ucretsiz';
export type CountryId = 'all' | 'TR' | 'DE' | 'US' | 'GB';
export type PeriodPreset = 'all' | 'quarter' | 'month30';

export type NavSection =
  | 'overview'
  | 'users'
  | 'subscriptions'
  | 'payments'
  | 'packages'
  | 'tickets'
  | 'sql'
  | 'export';

export interface PackageMeta {
  id: Exclude<PackageId, 'all'>;
  name: string;
  tagline: string;
  baseSubscribers: number;
  monthlyPriceTry: number;
  baseMrrTry: number;
  growthPct: number;
  retentionPct: number;
  color: string;
  glowColor: string;
  gradientFrom: string;
  gradientTo: string;
  dotCount: number;
  orbitRadius: number;
  speedClass: string;
}

export const PACKAGES: PackageMeta[] = [
  {
    id: 'ekip',
    name: 'Ekip',
    tagline: 'Ortak çalışma alanları ve paylaşımlı AI bellek',
    baseSubscribers: 338,
    monthlyPriceTry: 1090,
    baseMrrTry: 368420,
    growthPct: 18.4,
    retentionPct: 94.2,
    color: '#FB7185',
    glowColor: 'rgba(251, 113, 133, 0.45)',
    gradientFrom: '#FB7185',
    gradientTo: '#F43F5E',
    dotCount: 34,
    orbitRadius: 112,
    speedClass: 'animate-orbit-inner',
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'Sınırsız akıl yürütme ve özel model yönlendirme',
    baseSubscribers: 252,
    monthlyPriceTry: 690,
    baseMrrTry: 173880,
    growthPct: 14.1,
    retentionPct: 89.6,
    color: '#FBBF24',
    glowColor: 'rgba(251, 191, 36, 0.45)',
    gradientFrom: '#FCD34D',
    gradientTo: '#F59E0B',
    dotCount: 38,
    orbitRadius: 146,
    speedClass: 'animate-orbit-fast',
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: 'Günlük hızlı yanıtlar ve belge analizi',
    baseSubscribers: 570,
    monthlyPriceTry: 222.28,
    baseMrrTry: 126700,
    growthPct: 22.8,
    retentionPct: 83.5,
    color: '#22D3EE',
    glowColor: 'rgba(34, 211, 238, 0.45)',
    gradientFrom: '#38BDF8',
    gradientTo: '#06B6D4',
    dotCount: 57,
    orbitRadius: 180,
    speedClass: 'animate-orbit-mid',
  },
  {
    id: 'ucretsiz',
    name: 'Ücretsiz',
    tagline: 'Başlangıç kotası ve keşif deneyimi',
    baseSubscribers: 2193,
    monthlyPriceTry: 0,
    baseMrrTry: 0,
    growthPct: 31.5,
    retentionPct: 62.4,
    color: '#A78BFA',
    glowColor: 'rgba(167, 139, 250, 0.4)',
    gradientFrom: '#C4B5FD',
    gradientTo: '#8B5CF6',
    dotCount: 96,
    orbitRadius: 214,
    speedClass: 'animate-orbit-slow',
  },
];

export const COUNTRIES: { id: CountryId; label: string; share: number; mrrFactor: number }[] = [
  { id: 'all', label: 'Tümü', share: 1, mrrFactor: 1 },
  { id: 'TR', label: 'Türkiye', share: 0.61, mrrFactor: 0.56 },
  { id: 'DE', label: 'Almanya', share: 0.17, mrrFactor: 0.21 },
  { id: 'US', label: 'ABD', share: 0.13, mrrFactor: 0.15 },
  { id: 'GB', label: 'İngiltere', share: 0.09, mrrFactor: 0.08 },
];

export const PERIOD_PRESETS: {
  id: PeriodPreset;
  label: string;
  startDate: string;
  endDate: string;
  collectionFactor: number;
  mauFactor: number;
  churnDelta: number;
}[] = [
  {
    id: 'all',
    label: 'Tüm dönem',
    startDate: '2025-01-01',
    endDate: '2026-12-11',
    collectionFactor: 1,
    mauFactor: 1,
    churnDelta: 0,
  },
  {
    id: 'quarter',
    label: 'Son çeyrek',
    startDate: '2026-09-11',
    endDate: '2026-12-11',
    collectionFactor: 0.29,
    mauFactor: 0.94,
    churnDelta: -2.4,
  },
  {
    id: 'month30',
    label: 'Son 30 gün',
    startDate: '2026-11-11',
    endDate: '2026-12-11',
    collectionFactor: 0.11,
    mauFactor: 0.89,
    churnDelta: -4.1,
  },
];

export interface MonthlyRevenuePoint {
  month: string;
  ekip: number;
  pro: number;
  plus: number;
  totalSubs: number;
}

export const MONTHLY_REVENUE_SERIES: MonthlyRevenuePoint[] = [
  { month: 'May', ekip: 215, pro: 112, plus: 74, totalSubs: 2140 },
  { month: 'Haz', ekip: 238, pro: 124, plus: 82, totalSubs: 2310 },
  { month: 'Tem', ekip: 264, pro: 135, plus: 91, totalSubs: 2520 },
  { month: 'Ağu', ekip: 289, pro: 142, plus: 98, totalSubs: 2715 },
  { month: 'Eyl', ekip: 312, pro: 151, plus: 106, totalSubs: 2890 },
  { month: 'Eki', ekip: 334, pro: 161, plus: 114, totalSubs: 3080 },
  { month: 'Kas', ekip: 351, pro: 168, plus: 121, totalSubs: 3220 },
  { month: 'Ara', ekip: 368, pro: 174, plus: 127, totalSubs: 3353 },
];

export interface LiveEventItem {
  id: string;
  user: string;
  company: string;
  action: string;
  packageId: Exclude<PackageId, 'all'>;
  amount: string;
  timeAgo: string;
  country: Exclude<CountryId, 'all'>;
}

export const LIVE_SUBSCRIPTION_EVENTS: LiveEventItem[] = [
  {
    id: 'ev-1',
    user: 'Selin Karahan',
    company: 'Kuzey Stüdyo',
    action: 'Ekip paketine yükseltti',
    packageId: 'ekip',
    amount: '+₺1.090/ay',
    timeAgo: '3 dk önce',
    country: 'TR',
  },
  {
    id: 'ev-2',
    user: 'Mert Demirtaş',
    company: 'VeriLab',
    action: 'Pro yıllık yenileme',
    packageId: 'pro',
    amount: '+₺6.900',
    timeAgo: '11 dk önce',
    country: 'DE',
  },
  {
    id: 'ev-3',
    user: 'Deniz Aksoy',
    company: 'Bireysel',
    action: 'Plus aboneliği başlattı',
    packageId: 'plus',
    amount: '+₺229/ay',
    timeAgo: '19 dk önce',
    country: 'TR',
  },
  {
    id: 'ev-4',
    user: 'Clara Lindqvist',
    company: 'Nordic Ops',
    action: 'Ekip koltuk ekledi (+4)',
    packageId: 'ekip',
    amount: '+₺4.360/ay',
    timeAgo: '34 dk önce',
    country: 'GB',
  },
  {
    id: 'ev-5',
    user: 'Kaan Yıldırım',
    company: 'Bireysel',
    action: 'Ücretsiz hesaptan Pro geçişi',
    packageId: 'pro',
    amount: '+₺690/ay',
    timeAgo: '48 dk önce',
    country: 'US',
  },
];

export interface SubscriberRow {
  id: string;
  name: string;
  email: string;
  country: Exclude<CountryId, 'all'>;
  packageId: Exclude<PackageId, 'all'>;
  mrr: number;
  status: 'Aktif' | 'Deneme' | 'Riskli';
  lastSeen: string;
  usagePct: number;
}

export const SUBSCRIBERS_TABLE: SubscriberRow[] = [
  {
    id: 'USR-4812',
    name: 'Selin Karahan',
    email: 'selin@kuzeystudio.com',
    country: 'TR',
    packageId: 'ekip',
    mrr: 1090,
    status: 'Aktif',
    lastSeen: '2 dk önce',
    usagePct: 88,
  },
  {
    id: 'USR-4809',
    name: 'Mert Demirtaş',
    email: 'mert@verilab.de',
    country: 'DE',
    packageId: 'pro',
    mrr: 690,
    status: 'Aktif',
    lastSeen: '14 dk önce',
    usagePct: 74,
  },
  {
    id: 'USR-4804',
    name: 'Clara Lindqvist',
    email: 'clara@nordicops.co.uk',
    country: 'GB',
    packageId: 'ekip',
    mrr: 4360,
    status: 'Aktif',
    lastSeen: '34 dk önce',
    usagePct: 92,
  },
  {
    id: 'USR-4798',
    name: 'Deniz Aksoy',
    email: 'deniz.aksoy@gmail.com',
    country: 'TR',
    packageId: 'plus',
    mrr: 229,
    status: 'Aktif',
    lastSeen: '1 saat önce',
    usagePct: 61,
  },
  {
    id: 'USR-4791',
    name: 'Kaan Yıldırım',
    email: 'kaan@yildirim.io',
    country: 'US',
    packageId: 'pro',
    mrr: 690,
    status: 'Deneme',
    lastSeen: '2 saat önce',
    usagePct: 45,
  },
  {
    id: 'USR-4785',
    name: 'Elif Şahin',
    email: 'elif@sahindesign.tr',
    country: 'TR',
    packageId: 'plus',
    mrr: 229,
    status: 'Riskli',
    lastSeen: '9 gün önce',
    usagePct: 18,
  },
  {
    id: 'USR-4779',
    name: 'Bora Çetin',
    email: 'bora@cetin.ai',
    country: 'TR',
    packageId: 'ucretsiz',
    mrr: 0,
    status: 'Aktif',
    lastSeen: '5 saat önce',
    usagePct: 95,
  },
];

export interface SupportTicket {
  id: string;
  subject: string;
  customer: string;
  packageId: Exclude<PackageId, 'all'>;
  priority: 'Normal' | 'Düşük' | 'Orta';
  status: 'Açık' | 'Yanıt bekliyor' | 'İnceleniyor';
  updatedAt: string;
}

export const SUPPORT_TICKETS: SupportTicket[] = [
  {
    id: 'TLP-1042',
    subject: 'Ekip çalışma alanına SSO bağlantısı ekleme',
    customer: 'Kuzey Stüdyo',
    packageId: 'ekip',
    priority: 'Orta',
    status: 'İnceleniyor',
    updatedAt: '18 dk önce',
  },
  {
    id: 'TLP-1041',
    subject: 'Fatura unvan değişikliği ve e-arşiv talebi',
    customer: 'VeriLab GmbH',
    packageId: 'pro',
    priority: 'Normal',
    status: 'Açık',
    updatedAt: '1 saat önce',
  },
  {
    id: 'TLP-1039',
    subject: 'Plus paket token kotası sıfırlama tarihi',
    customer: 'Deniz Aksoy',
    packageId: 'plus',
    priority: 'Düşük',
    status: 'Yanıt bekliyor',
    updatedAt: '3 saat önce',
  },
  {
    id: 'TLP-1036',
    subject: 'PostgreSQL dışa aktarım formatı UTF-8 ayarı',
    customer: 'Nordic Ops',
    packageId: 'ekip',
    priority: 'Normal',
    status: 'Açık',
    updatedAt: '5 saat önce',
  },
];

export const SAMPLE_SQL_QUERIES = [
  {
    name: 'Paket bazlı aktif abone ve MRR özeti',
    sql: `SELECT p.ad AS paket, COUNT(a.id) AS aktif_abone,
       ROUND(SUM(a.aylik_tutar)) AS mrr_try
FROM abonelikler a
JOIN paketler p ON p.id = a.paket_id
WHERE a.durum = 'aktif'
GROUP BY p.ad
ORDER BY mrr_try DESC;`,
    rows: [
      { paket: 'Ekip', aktif_abone: '338', mrr_try: '₺368.420' },
      { paket: 'Pro', aktif_abone: '252', mrr_try: '₺173.880' },
      { paket: 'Plus', aktif_abone: '570', mrr_try: '₺126.700' },
      { paket: 'Ücretsiz', aktif_abone: '2.193', mrr_try: '₺0' },
    ],
  },
  {
    name: 'Ülkelere göre son 30 gün tahsilat dağılımı',
    sql: `SELECT k.ulke, COUNT(*) AS odeme_sayisi,
       SUM(o.tutar) AS toplam_tahsilat
FROM odemeler o
JOIN kullanicilar k ON k.id = o.kullanici_id
WHERE o.basarili = true
  AND o.tarih >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY k.ulke
ORDER BY toplam_tahsilat DESC;`,
    rows: [
      { ulke: 'Türkiye (TR)', odeme_sayisi: '712', toplam_tahsilat: '₺392.400' },
      { ulke: 'Almanya (DE)', odeme_sayisi: '198', toplam_tahsilat: '₺147.100' },
      { ulke: 'ABD (US)', odeme_sayisi: '146', toplam_tahsilat: '₺105.000' },
      { ulke: 'İngiltere (GB)', odeme_sayisi: '104', toplam_tahsilat: '₺56.200' },
    ],
  },
];

export interface ComputedDashboardMetrics {
  mrrTry: number;
  activeSubscribers: number;
  collectionTry: number;
  mauCount: number;
  churnPct: number;
  cancelledPaidCount: number;
  paidSubscribers: number;
  paidSharePct: number;
  pendingTickets: number;
  packageCounts: Record<Exclude<PackageId, 'all'>, number>;
  packageMrr: Record<Exclude<PackageId, 'all'>, number>;
}

export function computeDashboardMetrics(
  packageId: PackageId,
  countryId: CountryId,
  presetId: PeriodPreset,
  startDate?: string,
  endDate?: string
): ComputedDashboardMetrics {
  const country = COUNTRIES.find((c) => c.id === countryId) ?? COUNTRIES[0];
  const preset = PERIOD_PRESETS.find((p) => p.id === presetId) ?? PERIOD_PRESETS[0];

  let dateScale = 1;
  if (startDate && endDate) {
    const startMs = new Date(startDate).getTime();
    const endMs = new Date(endDate).getTime();
    const fullMs = new Date('2026-12-11').getTime() - new Date('2025-01-01').getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs && fullMs > 0) {
      const spanRatio = Math.min(1.15, Math.max(0.08, (endMs - startMs) / fullMs));
      if (presetId === 'all' && (startDate !== '2025-01-01' || endDate !== '2026-12-11')) {
        dateScale = spanRatio;
      }
    }
  }

  const packageCounts = {
    ekip: Math.round(338 * country.share),
    pro: Math.round(252 * country.share),
    plus: Math.round(570 * country.share),
    ucretsiz: Math.round(2193 * country.share),
  };

  const packageMrr = {
    ekip: Math.round(368420 * country.mrrFactor),
    pro: Math.round(173880 * country.mrrFactor),
    plus: Math.round(126700 * country.mrrFactor),
    ucretsiz: 0,
  };

  if (countryId === 'all') {
    packageCounts.ekip = 338;
    packageCounts.pro = 252;
    packageCounts.plus = 570;
    packageCounts.ucretsiz = 2193;
    packageMrr.ekip = 368420;
    packageMrr.pro = 173880;
    packageMrr.plus = 126700;
  }

  const selectedPackages =
    packageId === 'all'
      ? (['ekip', 'pro', 'plus', 'ucretsiz'] as const)
      : ([packageId] as const);

  const activeSubscribers = selectedPackages.reduce((sum, id) => sum + packageCounts[id], 0);
  const mrrTry = selectedPackages.reduce((sum, id) => sum + packageMrr[id], 0);

  const paidSubscribers =
    packageId === 'all'
      ? packageCounts.ekip + packageCounts.pro + packageCounts.plus
      : packageId === 'ucretsiz'
        ? 0
        : packageCounts[packageId];

  const paidSharePct =
    activeSubscribers > 0 ? Number(((paidSubscribers / activeSubscribers) * 100).toFixed(1)) : 0;

  const mrrShareOfTotal = mrrTry / 669000;
  const collectionTry =
    packageId === 'ucretsiz'
      ? 0
      : Math.round(7000000 * mrrShareOfTotal * preset.collectionFactor * dateScale);

  const mauShare = activeSubscribers / 3353;
  const mauCount = Math.round(2152 * mauShare * preset.mauFactor);

  const baseChurnByPkg: Record<PackageId, number> = {
    all: 23.6,
    ekip: 11.4,
    pro: 18.2,
    plus: 29.8,
    ucretsiz: 34.5,
  };

  const churnPct = Number(
    Math.max(4.5, baseChurnByPkg[packageId] + preset.churnDelta).toFixed(1)
  );

  const baseCancelledByPkg: Record<PackageId, number> = {
    all: 393,
    ekip: 44,
    pro: 78,
    plus: 271,
    ucretsiz: 0,
  };
  const cancelledPaidCount = Math.round(
    baseCancelledByPkg[packageId] * country.share * preset.collectionFactor
  );

  const baseTicketsByPkg: Record<PackageId, number> = {
    all: 10,
    ekip: 4,
    pro: 3,
    plus: 2,
    ucretsiz: 1,
  };
  const pendingTickets = Math.max(
    1,
    Math.round(baseTicketsByPkg[packageId] * (countryId === 'all' ? 1 : 0.45))
  );

  return {
    mrrTry,
    activeSubscribers,
    collectionTry,
    mauCount,
    churnPct,
    cancelledPaidCount,
    paidSubscribers,
    paidSharePct,
    pendingTickets,
    packageCounts,
    packageMrr,
  };
}

export function formatTurkishCurrencyCompact(amount: number): { value: string; unit: string } {
  if (amount === 0) return { value: '₺0', unit: '' };
  if (amount >= 1000000) {
    const mn = amount / 1000000;
    const formatted = Number.isInteger(mn)
      ? mn.toLocaleString('tr-TR')
      : mn.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    return { value: `₺${formatted}`, unit: 'mn' };
  }
  if (amount >= 1000) {
    const bin = Math.round(amount / 1000);
    return { value: `₺${bin.toLocaleString('tr-TR')}`, unit: 'bin' };
  }
  return { value: `₺${amount.toLocaleString('tr-TR')}`, unit: '' };
}

export function formatTurkishInt(n: number): string {
  return Math.round(n).toLocaleString('tr-TR');
}

// ============================================================================
// 3. GÜNEŞ VE YÖRÜNGE BİLEŞENİ
// ============================================================================

const STAR_FIELD = [
  { x: 42, y: 58, r: 1.2, o: 0.45 },
  { x: 96, y: 112, r: 0.9, o: 0.3 },
  { x: 438, y: 74, r: 1.3, o: 0.45 },
  { x: 462, y: 184, r: 1.0, o: 0.35 },
  { x: 64, y: 392, r: 1.1, o: 0.35 },
  { x: 422, y: 416, r: 1.4, o: 0.5 },
  { x: 356, y: 46, r: 0.9, o: 0.35 },
  { x: 140, y: 448, r: 1.0, o: 0.3 },
  { x: 452, y: 318, r: 0.9, o: 0.28 },
  { x: 36, y: 244, r: 1.2, o: 0.4 },
];

function SolarOrbitViz({
  selectedPackage,
  onSelectPackage,
  mrrTry,
  packageCounts,
  packageMrr,
}: {
  selectedPackage: PackageId;
  onSelectPackage: (pkg: PackageId) => void;
  mrrTry: number;
  packageCounts: Record<Exclude<PackageId, 'all'>, number>;
  packageMrr: Record<Exclude<PackageId, 'all'>, number>;
}) {
  const [hoveredPkg, setHoveredPkg] = useState<Exclude<PackageId, 'all'> | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  const activeFocus = hoveredPkg ?? (selectedPackage !== 'all' ? selectedPackage : null);
  const focusedPkgMeta = activeFocus ? PACKAGES.find((p) => p.id === activeFocus) ?? null : null;

  const displayedMrr = useMemo(() => {
    if (hoveredPkg) {
      return formatTurkishCurrencyCompact(packageMrr[hoveredPkg]);
    }
    return formatTurkishCurrencyCompact(mrrTry);
  }, [hoveredPkg, mrrTry, packageMrr]);

  const cx = 250;
  const cy = 250;

  return (
    <div className="relative flex flex-col items-center justify-between select-none">
      <div className="w-full flex items-center justify-between gap-3 mb-1 px-1">
        <div className="text-xs text-slate-400 flex items-center gap-2 min-w-0">
          <span className="truncate">
            {selectedPackage === 'all'
              ? 'Tüm paket yörüngeleri aktif'
              : `Seçili yörünge: ${PACKAGES.find((p) => p.id === selectedPackage)?.name}`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedPackage !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectPackage('all')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Tümünü göster
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-300 bg-white/[0.04] border border-white/10 hover:bg-white/[0.08] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPaused ? (
              <Play className="w-3 h-3 text-amber-400" />
            ) : (
              <Pause className="w-3 h-3 text-amber-400" />
            )}
            {isPaused ? 'Oynat' : 'Duraklat'}
          </button>
        </div>
      </div>

      <div className="relative w-full max-w-[490px] aspect-square flex items-center justify-center">
        <div
          className="pointer-events-none absolute inset-6 rounded-full blur-3xl transition-all duration-500"
          style={{
            background: focusedPkgMeta
              ? `radial-gradient(circle, ${focusedPkgMeta.glowColor} 0%, rgba(251, 146, 60, 0.14) 38%, transparent 72%)`
              : 'radial-gradient(circle, rgba(251, 146, 60, 0.28) 0%, rgba(244, 63, 94, 0.14) 34%, rgba(139, 92, 246, 0.08) 60%, transparent 74%)',
          }}
        />

        <svg viewBox="0 0 500 500" className="w-full h-full overflow-visible">
          <defs>
            <radialGradient id="soleaSunCore" cx="42%" cy="38%" r="65%">
              <stop offset="0%" stopColor="#FFF7C2" />
              <stop offset="28%" stopColor="#FFC847" />
              <stop offset="68%" stopColor="#FF7A2F" />
              <stop offset="100%" stopColor="#E11D48" />
            </radialGradient>
            <radialGradient id="soleaSunCorona" cx="50%" cy="50%" r="50%">
              <stop offset="45%" stopColor="#FB923C" stopOpacity="0.48" />
              <stop offset="75%" stopColor="#F43F5E" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
            </radialGradient>
            <filter id="orbitGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {STAR_FIELD.map((star, idx) => (
            <circle key={idx} cx={star.x} cy={star.y} r={star.r} fill="#E9D5FF" opacity={star.o} />
          ))}

          {[...PACKAGES].reverse().map((pkg, revIdx) => {
            const isHighlighted = activeFocus === pkg.id;
            const isDimmed = activeFocus !== null && activeFocus !== pkg.id;
            const dotRadius = pkg.id === 'ucretsiz' ? 2.2 : pkg.id === 'plus' ? 2.5 : 2.8;

            const dots = Array.from({ length: pkg.dotCount }, (_, i) => {
              const angle = (i / pkg.dotCount) * Math.PI * 2;
              return {
                x: cx + Math.cos(angle) * pkg.orbitRadius,
                y: cy + Math.sin(angle) * pkg.orbitRadius,
                isHighlightNode: i % Math.max(6, Math.floor(pkg.dotCount / 4)) === 0,
              };
            });

            const planetAngle = (revIdx * 1.45 + 0.35) * Math.PI * 0.5;
            const px = cx + Math.cos(planetAngle) * pkg.orbitRadius;
            const py = cy + Math.sin(planetAngle) * pkg.orbitRadius;

            return (
              <g
                key={pkg.id}
                onMouseEnter={() => setHoveredPkg(pkg.id)}
                onMouseLeave={() => setHoveredPkg(null)}
                onClick={() => onSelectPackage(selectedPackage === pkg.id ? 'all' : pkg.id)}
                className="cursor-pointer transition-opacity duration-300"
                style={{ opacity: isDimmed ? 0.28 : 1 }}
              >
                <circle cx={cx} cy={cy} r={pkg.orbitRadius} fill="none" stroke="transparent" strokeWidth={22} />
                <circle
                  cx={cx}
                  cy={cy}
                  r={pkg.orbitRadius}
                  fill="none"
                  stroke={pkg.color}
                  strokeWidth={isHighlighted ? 2 : 1}
                  strokeOpacity={isHighlighted ? 0.65 : 0.2}
                  filter={isHighlighted ? 'url(#orbitGlow)' : undefined}
                />
                <g
                  className={`${pkg.speedClass} ${isPaused || isHighlighted ? 'orbit-paused' : ''}`}
                  style={{ transformOrigin: `${cx}px ${cy}px` }}
                >
                  {dots.map((dot, idx) => (
                    <circle
                      key={idx}
                      cx={dot.x}
                      cy={dot.y}
                      r={isHighlighted && dot.isHighlightNode ? dotRadius + 1.1 : dotRadius}
                      fill={pkg.color}
                      opacity={dot.isHighlightNode ? 0.95 : 0.72}
                    />
                  ))}
                  <circle cx={px} cy={py} r={isHighlighted ? 7.5 : 5.5} fill={pkg.color} opacity={0.32} />
                  <circle
                    cx={px}
                    cy={py}
                    r={isHighlighted ? 4.8 : 3.6}
                    fill="#FFFFFF"
                    stroke={pkg.color}
                    strokeWidth={2}
                    filter="url(#orbitGlow)"
                  />
                </g>
              </g>
            );
          })}

          {PACKAGES.map((pkg) => {
            const isHighlighted = activeFocus === pkg.id;
            const isDimmed = activeFocus !== null && activeFocus !== pkg.id;
            const labelAngles: Record<Exclude<PackageId, 'all'>, number> = {
              ekip: (-125 * Math.PI) / 180,
              pro: (-119 * Math.PI) / 180,
              plus: (-113 * Math.PI) / 180,
              ucretsiz: (-107 * Math.PI) / 180,
            };
            const angle = labelAngles[pkg.id];
            const lx = cx + Math.cos(angle) * pkg.orbitRadius;
            const ly = cy + Math.sin(angle) * pkg.orbitRadius;

            return (
              <g
                key={`label-${pkg.id}`}
                onMouseEnter={() => setHoveredPkg(pkg.id)}
                onMouseLeave={() => setHoveredPkg(null)}
                onClick={() => onSelectPackage(selectedPackage === pkg.id ? 'all' : pkg.id)}
                className="cursor-pointer transition-opacity duration-300"
                style={{ opacity: isDimmed ? 0.32 : 1 }}
              >
                <rect
                  x={lx - 86}
                  y={ly - 11}
                  width={84}
                  height={20}
                  rx={6}
                  fill="#0D091D"
                  fillOpacity={isHighlighted ? 0.94 : 0.8}
                  stroke={pkg.color}
                  strokeOpacity={isHighlighted ? 0.7 : 0.25}
                  strokeWidth={1}
                />
                <text
                  x={lx - 44}
                  y={ly + 2.5}
                  textAnchor="middle"
                  className="text-[10.5px] font-semibold"
                  fill={isHighlighted ? pkg.color : '#F8FAFC'}
                >
                  {pkg.name}{' '}
                  <tspan fill={pkg.color} style={{ fontWeight: 600 }}>
                    {formatTurkishInt(packageCounts[pkg.id])}
                  </tspan>
                </text>
              </g>
            );
          })}

          <g onClick={() => onSelectPackage('all')} className="cursor-pointer">
            <circle
              cx={cx}
              cy={cy}
              r={88}
              fill="url(#soleaSunCorona)"
              className="animate-solar-breathe"
              style={{ transformOrigin: `${cx}px ${cy}px` }}
            />
            <circle
              cx={cx}
              cy={cy}
              r={74}
              fill="none"
              stroke="#FDBA74"
              strokeWidth={1}
              strokeDasharray="6 10"
              strokeOpacity={0.55}
              className={isPaused ? '' : 'animate-orbit-fast'}
              style={{ transformOrigin: `${cx}px ${cy}px` }}
            />
            <circle cx={cx} cy={cy} r={67} fill="url(#soleaSunCore)" filter="url(#orbitGlow)" />
            <circle cx={cx} cy={cy} r={65.5} fill="none" stroke="#FEF08A" strokeOpacity={0.45} strokeWidth={1.2} />
          </g>
        </svg>

        <button
          type="button"
          onClick={() => onSelectPackage('all')}
          className="absolute inset-0 m-auto w-[130px] h-[130px] rounded-full flex flex-col items-center justify-center text-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <span className="text-[10.5px] font-semibold tracking-wide text-[#2A0E05]/80 mb-0.5">
            {hoveredPkg
              ? `${PACKAGES.find((p) => p.id === hoveredPkg)?.name} MRR`
              : 'Aylık gelir (MRR)'}
          </span>
          <motion.span
            key={displayedMrr.value + displayedMrr.unit}
            initial={{ opacity: 0.5, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2 }}
            className="font-display text-[23px] leading-tight font-bold text-[#1B0904] font-mono-num"
          >
            {displayedMrr.value}{' '}
            {displayedMrr.unit && <span className="text-[17px]">{displayedMrr.unit}</span>}
          </motion.span>
          <span className="mt-1 text-[10px] font-semibold text-[#3B1306]/80">
            {focusedPkgMeta
              ? `${formatTurkishInt(packageCounts[focusedPkgMeta.id])} abone`
              : '3.353 toplam abone'}
          </span>
        </button>
      </div>

      <div className="w-full max-w-[490px] mt-1 space-y-2.5">
        <AnimatePresence mode="wait">
          {focusedPkgMeta ? (
            <motion.div
              key={focusedPkgMeta.id}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <span className="inline-block w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: focusedPkgMeta.color }} />
                  <span>{focusedPkgMeta.name} paketi</span>
                  <span className="text-slate-400 font-normal">·</span>
                  <span className="text-slate-300 font-normal truncate">{focusedPkgMeta.tagline}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0 text-xs font-mono-num">
                <span className="text-emerald-300 font-semibold">
                  +%{focusedPkgMeta.growthPct.toLocaleString('tr-TR')} büyüme
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-200">
                  %{focusedPkgMeta.retentionPct.toLocaleString('tr-TR')} tutundurma
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.p
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center text-xs text-slate-400 py-1.5"
            >
              Her nokta yaklaşık 10–20 aktif aboneyi temsil eder · Bir yörüngeye tıklayarak tüm paneli o pakete filtreleyin
            </motion.p>
          )}
        </AnimatePresence>

        <div className="grid grid-cols-4 gap-2">
          {PACKAGES.map((pkg) => {
            const isSelected = selectedPackage === pkg.id;
            const count = packageCounts[pkg.id];
            return (
              <button
                key={pkg.id}
                type="button"
                onMouseEnter={() => setHoveredPkg(pkg.id)}
                onMouseLeave={() => setHoveredPkg(null)}
                onClick={() => onSelectPackage(isSelected ? 'all' : pkg.id)}
                className={`group relative flex flex-col items-start px-3 py-2 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-white/[0.09] border-white/30 shadow-sm'
                    : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.06] hover:border-white/20'
                }`}
                style={{
                  boxShadow: isSelected ? `0 0 22px -6px ${pkg.glowColor}` : undefined,
                }}
              >
                <div className="w-full flex items-center justify-between gap-1 mb-0.5">
                  <span className="text-[11px] font-semibold text-slate-200 whitespace-nowrap">
                    {pkg.name}
                  </span>
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: pkg.color }} />
                </div>
                <span className="font-mono-num text-sm font-bold" style={{ color: pkg.color }}>
                  {formatTurkishInt(count)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. KPI IZGARASI VE SPARKLINE BİLEŞENİ
// ============================================================================

function useAnimatedValue(target: number, duration = 420): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    const start = currentRef.current;
    const diff = target - start;
    if (Math.abs(diff) < 0.01) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = start + diff * eased;
      currentRef.current = next;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
        setDisplay(target);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return display;
}

function MiniSparkline({ points, color, id }: { points: number[]; color: string; id: string }) {
  const width = 92;
  const height = 30;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;

  const coords = points.map((val, idx) => {
    const x = (idx / (points.length - 1)) * width;
    const y = height - 4 - ((val - min) / span) * (height - 8);
    return { x, y };
  });

  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible shrink-0">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${id})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="3" fill="#0B0818" stroke={color} strokeWidth="2" />
    </svg>
  );
}

function KpiGrid({
  metrics,
  onNavigate,
}: {
  metrics: ComputedDashboardMetrics;
  onNavigate: (section: NavSection) => void;
}) {
  const animSubs = useAnimatedValue(metrics.activeSubscribers);
  const animMrr = useAnimatedValue(metrics.mrrTry);
  const animCollection = useAnimatedValue(metrics.collectionTry);
  const animMau = useAnimatedValue(metrics.mauCount);
  const animChurn = useAnimatedValue(metrics.churnPct);
  const animPaid = useAnimatedValue(metrics.paidSubscribers);
  const animTickets = useAnimatedValue(metrics.pendingTickets);

  const mrrDisplay = formatTurkishCurrencyCompact(animMrr);
  const collectionDisplay = formatTurkishCurrencyCompact(animCollection);

  const cards = [
    {
      id: 'subs',
      value: formatTurkishInt(animSubs),
      label: 'Aktif abone',
      subtext: `${mrrDisplay.value}${mrrDisplay.unit ? ' ' + mrrDisplay.unit : ''} aylık tekrarlayan gelir`,
      delta: '+%14,8',
      deltaPositive: true as boolean | null,
      accent: '#FBBF24',
      glow: 'rgba(251, 191, 36, 0.22)',
      spark: [42, 48, 46, 55, 61, 68, 76, 84],
      targetSection: 'subscriptions' as NavSection,
    },
    {
      id: 'collection',
      value: `${collectionDisplay.value}${collectionDisplay.unit ? ' ' + collectionDisplay.unit : ''}`,
      label: 'Seçili dönemde tahsilat',
      subtext: 'Başarılı ödemeler',
      delta: '+%19,2',
      deltaPositive: true as boolean | null,
      accent: '#34D399',
      glow: 'rgba(52, 211, 153, 0.22)',
      spark: [30, 35, 42, 40, 51, 58, 64, 75],
      targetSection: 'payments' as NavSection,
    },
    {
      id: 'mau',
      value: formatTurkishInt(animMau),
      label: 'Son 30 günde aktif kullanıcı',
      subtext: 'Dönem sonuna göre',
      delta: '+%9,4',
      deltaPositive: true as boolean | null,
      accent: '#22D3EE',
      glow: 'rgba(34, 211, 238, 0.22)',
      spark: [52, 54, 58, 57, 63, 66, 70, 74],
      targetSection: 'users' as NavSection,
    },
    {
      id: 'churn',
      value: `%${animChurn.toFixed(1).replace('.', ',')}`,
      label: 'İptal oranı',
      subtext: `${formatTurkishInt(metrics.cancelledPaidCount)} ücretli abonelik iptal edildi`,
      delta: '-%1,8',
      deltaPositive: false as boolean | null,
      accent: '#FB7185',
      glow: 'rgba(251, 113, 133, 0.22)',
      spark: [66, 63, 64, 60, 58, 54, 52, 49],
      targetSection: 'subscriptions' as NavSection,
    },
    {
      id: 'paid',
      value: formatTurkishInt(animPaid),
      label: 'Ücretli abone',
      subtext: `Aktif abonelerin %${metrics.paidSharePct.toLocaleString('tr-TR')} kadarı`,
      delta: '+%11,6',
      deltaPositive: true as boolean | null,
      accent: '#A78BFA',
      glow: 'rgba(167, 139, 250, 0.24)',
      spark: [38, 41, 45, 49, 53, 57, 62, 68],
      targetSection: 'packages' as NavSection,
    },
    {
      id: 'tickets',
      value: formatTurkishInt(animTickets),
      label: 'Bekleyen destek talebi',
      subtext: 'Yüksek öncelikli talep yok',
      delta: 'Sabit',
      deltaPositive: null,
      accent: '#38BDF8',
      glow: 'rgba(56, 189, 248, 0.22)',
      spark: [14, 12, 15, 11, 13, 10, 11, 10],
      targetSection: 'tickets' as NavSection,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 h-full content-center">
      {cards.map((card) => (
        <button
          key={card.id}
          type="button"
          onClick={() => onNavigate(card.targetSection)}
          className="group relative flex flex-col justify-between p-4 rounded-2xl bg-[#120E24]/85 border border-white/[0.08] hover:border-white/20 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          style={{
            backgroundImage: `radial-gradient(circle at 92% 14%, ${card.glow}, transparent 58%)`,
          }}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span
                className="font-display font-mono-num text-[28px] sm:text-[31px] font-bold tracking-tight leading-none block"
                style={{ color: card.id === 'subs' ? '#FBBF24' : '#F8FAFC' }}
              >
                {card.value}
              </span>
              <span className="mt-2 block text-[13.5px] font-semibold text-slate-100">
                {card.label}
              </span>
            </div>
            <MiniSparkline points={card.spark} color={card.accent} id={card.id} />
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between gap-2">
            <span className="text-[11.5px] text-slate-400 truncate">{card.subtext}</span>
            <span
              className="inline-flex items-center gap-0.5 text-[11px] font-mono-num font-semibold shrink-0"
              style={{
                color:
                  card.deltaPositive === true
                    ? '#34D399'
                    : card.deltaPositive === false
                      ? '#FB7185'
                      : '#94A3B8',
              }}
            >
              {card.deltaPositive === true && <ArrowUpRight className="w-3.5 h-3.5" />}
              {card.deltaPositive === false && <ArrowDownRight className="w-3.5 h-3.5" />}
              {card.deltaPositive === null && <Minus className="w-3.5 h-3.5" />}
              {card.delta}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

// ============================================================================
// 5. GELİR İVMESİ VE PAKET SAĞLIĞI GRAFİKLERİ
// ============================================================================

function RevenueAnalytics({
  selectedPackage,
  onSelectPackage,
  metrics,
}: {
  selectedPackage: PackageId;
  onSelectPackage: (pkg: PackageId) => void;
  metrics: ComputedDashboardMetrics;
}) {
  const [chartMode, setChartMode] = useState<'revenue' | 'subs'>('revenue');
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(
    MONTHLY_REVENUE_SERIES.length - 1
  );

  const maxRevenue = Math.max(
    ...MONTHLY_REVENUE_SERIES.map((d) => {
      if (selectedPackage === 'ekip') return d.ekip;
      if (selectedPackage === 'pro') return d.pro;
      if (selectedPackage === 'plus') return d.plus;
      return d.ekip + d.pro + d.plus;
    })
  );

  const maxSubs = Math.max(...MONTHLY_REVENUE_SERIES.map((d) => d.totalSubs));

  const activePoint =
    hoveredMonthIdx !== null
      ? MONTHLY_REVENUE_SERIES[hoveredMonthIdx]
      : MONTHLY_REVENUE_SERIES[MONTHLY_REVENUE_SERIES.length - 1];

  const filteredEvents =
    selectedPackage === 'all'
      ? LIVE_SUBSCRIPTION_EVENTS
      : LIVE_SUBSCRIPTION_EVENTS.filter((e) => e.packageId === selectedPackage);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      <section className="xl:col-span-7 rounded-2xl bg-[#120E24]/85 border border-white/[0.08] p-5 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Gelir ve büyüme ivmesi
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Ücretli paketlerin aylık MRR katkısı ve büyüme eğrisi
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setChartMode('revenue')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'revenue'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Gelir (₺ bin)
            </button>
            <button
              type="button"
              onClick={() => setChartMode('subs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                chartMode === 'subs'
                  ? 'bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Abone hacmi
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/[0.06] mb-5 text-xs">
          <div className="flex items-center gap-2 text-slate-200 font-semibold">
            <span className="text-amber-300">{activePoint.month} 2026</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-num text-slate-300">
              {chartMode === 'revenue'
                ? `Toplam ₺${(
                    selectedPackage === 'ekip'
                      ? activePoint.ekip
                      : selectedPackage === 'pro'
                        ? activePoint.pro
                        : selectedPackage === 'plus'
                          ? activePoint.plus
                          : activePoint.ekip + activePoint.pro + activePoint.plus
                  ).toLocaleString('tr-TR')} bin`
                : `${activePoint.totalSubs.toLocaleString('tr-TR')} aktif abone`}
            </span>
          </div>

          <div className="flex items-center gap-4 text-[11.5px] font-mono-num">
            <span className="inline-flex items-center gap-1.5 text-rose-300">
              <span className="w-2 h-2 rounded-full bg-rose-400" />
              Ekip ₺{activePoint.ekip}b
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              Pro ₺{activePoint.pro}b
            </span>
            <span className="inline-flex items-center gap-1.5 text-cyan-300">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              Plus ₺{activePoint.plus}b
            </span>
          </div>
        </div>

        <div className="grid grid-cols-8 gap-2.5 sm:gap-3.5 items-end h-[210px] pt-4 px-1">
          {MONTHLY_REVENUE_SERIES.map((point, idx) => {
            const isHovered = hoveredMonthIdx === idx;
            const totalForPkg =
              selectedPackage === 'ekip'
                ? point.ekip
                : selectedPackage === 'pro'
                  ? point.pro
                  : selectedPackage === 'plus'
                    ? point.plus
                    : point.ekip + point.pro + point.plus;

            const heightPct =
              chartMode === 'revenue'
                ? Math.max(10, (totalForPkg / (maxRevenue || 1)) * 100)
                : Math.max(12, (point.totalSubs / maxSubs) * 100);

            const ekipPct = totalForPkg > 0 ? (point.ekip / totalForPkg) * 100 : 0;
            const proPct = totalForPkg > 0 ? (point.pro / totalForPkg) * 100 : 0;
            const plusPct = totalForPkg > 0 ? (point.plus / totalForPkg) * 100 : 0;

            return (
              <button
                key={point.month}
                type="button"
                onMouseEnter={() => setHoveredMonthIdx(idx)}
                onFocus={() => setHoveredMonthIdx(idx)}
                className="group flex flex-col items-center h-full justify-end gap-2 cursor-pointer focus:outline-none"
              >
                <div className="w-full h-[170px] flex items-end justify-center">
                  {chartMode === 'revenue' ? (
                    <motion.div
                      initial={{ scaleY: 0.2, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{ duration: 0.35, delay: idx * 0.03 }}
                      style={{ height: `${heightPct}%`, transformOrigin: 'bottom' }}
                      className={`w-full max-w-[38px] rounded-t-xl overflow-hidden flex flex-col-reverse transition-all duration-200 ${
                        isHovered
                          ? 'ring-2 ring-amber-300/70 brightness-110'
                          : 'opacity-85 group-hover:opacity-100'
                      }`}
                    >
                      {(selectedPackage === 'all' || selectedPackage === 'ekip') && (
                        <div
                          style={{
                            height: selectedPackage === 'ekip' ? '100%' : `${ekipPct}%`,
                            background: 'linear-gradient(180deg, #FB7185 0%, #E11D48 100%)',
                          }}
                        />
                      )}
                      {(selectedPackage === 'all' || selectedPackage === 'pro') && (
                        <div
                          style={{
                            height: selectedPackage === 'pro' ? '100%' : `${proPct}%`,
                            background: 'linear-gradient(180deg, #FCD34D 0%, #F59E0B 100%)',
                          }}
                        />
                      )}
                      {(selectedPackage === 'all' || selectedPackage === 'plus') && (
                        <div
                          style={{
                            height: selectedPackage === 'plus' ? '100%' : `${plusPct}%`,
                            background: 'linear-gradient(180deg, #67E8F9 0%, #06B6D4 100%)',
                          }}
                        />
                      )}
                      {selectedPackage === 'ucretsiz' && (
                        <div
                          className="h-full"
                          style={{ background: 'linear-gradient(180deg, #C4B5FD 0%, #8B5CF6 100%)' }}
                        />
                      )}
                    </motion.div>
                  ) : (
                    <motion.div
                      initial={{ scaleY: 0.2, opacity: 0.4 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{ duration: 0.35, delay: idx * 0.03 }}
                      style={{
                        height: `${heightPct}%`,
                        transformOrigin: 'bottom',
                        background: 'linear-gradient(180deg, #22D3EE 0%, #8B5CF6 100%)',
                      }}
                      className={`w-full max-w-[38px] rounded-t-xl transition-all duration-200 ${
                        isHovered
                          ? 'ring-2 ring-cyan-300/70 brightness-110'
                          : 'opacity-85 group-hover:opacity-100'
                      }`}
                    />
                  )}
                </div>

                <span
                  className={`text-[11px] font-medium transition-colors ${
                    isHovered ? 'text-amber-300 font-semibold' : 'text-slate-400'
                  }`}
                >
                  {point.month}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="xl:col-span-5 rounded-2xl bg-[#120E24]/85 border border-white/[0.08] p-5 flex flex-col justify-between gap-5">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Paket sağlığı ve dağılım
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">Gelir payı ve tutundurma performansı</p>
            </div>
            <span className="text-xs font-mono-num text-amber-300 font-semibold">
              {formatTurkishCurrencyCompact(metrics.mrrTry).value}{' '}
              {formatTurkishCurrencyCompact(metrics.mrrTry).unit}
            </span>
          </div>

          <div className="space-y-3">
            {PACKAGES.map((pkg) => {
              const pkgMrr = metrics.packageMrr[pkg.id];
              const totalPaidMrr =
                metrics.packageMrr.ekip + metrics.packageMrr.pro + metrics.packageMrr.plus || 1;
              const barPct =
                pkg.id === 'ucretsiz'
                  ? Math.round((metrics.packageCounts.ucretsiz / (metrics.activeSubscribers || 1)) * 100)
                  : Math.round((pkgMrr / totalPaidMrr) * 100);
              const isSelected = selectedPackage === pkg.id;

              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => onSelectPackage(isSelected ? 'all' : pkg.id)}
                  className={`w-full text-left p-2 rounded-xl transition-colors cursor-pointer ${
                    isSelected ? 'bg-white/[0.07]' : 'hover:bg-white/[0.035]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pkg.color }} />
                      <span className="font-semibold text-slate-100">{pkg.name}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-400 font-mono-num">
                        {formatTurkishInt(metrics.packageCounts[pkg.id])} abone
                      </span>
                    </div>
                    <span className="font-mono-num font-semibold text-slate-200">
                      {pkg.id === 'ucretsiz'
                        ? `%${barPct} pay`
                        : `${formatTurkishCurrencyCompact(pkgMrr).value} ${formatTurkishCurrencyCompact(pkgMrr).unit}`}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(8, barPct)}%` }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                      className="h-full rounded-full"
                      style={{ background: `linear-gradient(90deg, ${pkg.gradientFrom}, ${pkg.gradientTo})` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-3 border-t border-white/[0.07]">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-300">Son abonelik hareketleri</h3>
            <span className="text-[11px] text-slate-500">PostgreSQL akışı</span>
          </div>
          <div className="space-y-2">
            {filteredEvents.slice(0, 3).map((ev) => {
              const pkg = PACKAGES.find((p) => p.id === ev.packageId);
              return (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2.5 py-1.5 px-2.5 rounded-lg bg-white/[0.025] hover:bg-white/[0.05] transition-colors text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: pkg?.color ?? '#FBBF24' }} />
                    <div className="min-w-0">
                      <p className="text-slate-100 font-medium truncate">
                        {ev.user} <span className="text-slate-400 font-normal">· {ev.action}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono-num">
                    <span className="text-emerald-300 font-semibold">{ev.amount}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// 6. İKİNCİL MENÜ GÖRÜNÜMLERİ
// ============================================================================

function SecondaryViews({
  section,
  selectedPackage,
  onSelectPackage,
  onBackToOverview,
}: {
  section: Exclude<NavSection, 'overview'>;
  selectedPackage: PackageId;
  onSelectPackage: (pkg: PackageId) => void;
  onBackToOverview: () => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSqlIdx, setActiveSqlIdx] = useState(0);
  const [sqlRunStamp, setSqlRunStamp] = useState<string | null>(null);
  const [exportedFormat, setExportedFormat] = useState<string | null>(null);

  if (section === 'users' || section === 'subscriptions' || section === 'payments') {
    const filteredRows = SUBSCRIBERS_TABLE.filter((row) => {
      const matchesPkg = selectedPackage === 'all' || row.packageId === selectedPackage;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q);
      return matchesPkg && matchesSearch;
    });

    const titleMap = {
      users: 'Kullanıcılar',
      subscriptions: 'Abonelikler',
      payments: 'Ödemeler ve tahsilatlar',
    };

    const descMap = {
      users: 'Aktif kullanıcı hesapları, son görülme ve paket kullanım oranları.',
      subscriptions: 'Aktif, deneme ve yenileme riski taşıyan abonelik kayıtları.',
      payments: 'Başarılı tahsilatlar, aylık tekrarlayan fatura tutarları ve ülke dağılımı.',
    };

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              {titleMap[section]}
            </h1>
            <p className="text-sm text-slate-400 mt-1">{descMap[section]}</p>
          </div>
          <button
            type="button"
            onClick={onBackToOverview}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Güneş yörüngesine dön
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#120E24]/85 border border-white/[0.08]">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="İsim, e-posta veya ID ara..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400/60"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectPackage('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedPackage === 'all'
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              Tümü
            </button>
            {PACKAGES.map((pkg) => (
              <button
                key={pkg.id}
                type="button"
                onClick={() => onSelectPackage(pkg.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  selectedPackage === pkg.id
                    ? 'text-slate-950 font-semibold'
                    : 'bg-white/[0.04] text-slate-300 hover:bg-white/[0.08]'
                }`}
                style={selectedPackage === pkg.id ? { backgroundColor: pkg.color } : undefined}
              >
                {pkg.name}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#120E24]/85 border border-white/[0.08] overflow-hidden">
          {filteredRows.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-slate-300 font-medium">Eşleşen kayıt bulunamadı.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onSelectPackage('all');
                }}
                className="mt-3 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-400 text-slate-950 cursor-pointer"
              >
                Filtreleri sıfırla
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[11.5px] text-slate-400">
                    <th className="py-3 px-4 font-medium">Kullanıcı</th>
                    <th className="py-3 px-4 font-medium">Paket</th>
                    <th className="py-3 px-4 font-medium">Ülke</th>
                    <th className="py-3 px-4 font-medium">Durum</th>
                    <th className="py-3 px-4 font-medium">Kota kullanımı</th>
                    <th className="py-3 px-4 font-medium text-right">Aylık tutar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredRows.map((row) => {
                    const pkg = PACKAGES.find((p) => p.id === row.packageId);
                    return (
                      <tr key={row.id} className="hover:bg-white/[0.035] transition-colors h-[48px]">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-100">{row.name}</div>
                          <div className="text-xs text-slate-400">
                            {row.email} · <span className="font-mono-num">{row.id}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-xs" style={{ color: pkg?.color }}>
                            {pkg?.name}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-300 font-mono-num">{row.country}</td>
                        <td className="py-3 px-4 text-xs">
                          <span
                            className={
                              row.status === 'Aktif'
                                ? 'text-emerald-300'
                                : row.status === 'Deneme'
                                  ? 'text-amber-300'
                                  : 'text-rose-300'
                            }
                          >
                            {row.status} · <span className="text-slate-400">{row.lastSeen}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5 max-w-[140px]">
                            <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${row.usagePct}%`, backgroundColor: pkg?.color ?? '#FBBF24' }}
                              />
                            </div>
                            <span className="text-xs font-mono-num text-slate-300">%{row.usagePct}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-100">
                          {row.mrr > 0 ? `₺${row.mrr.toLocaleString('tr-TR')}` : 'Ücretsiz'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (section === 'packages') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Paketler</h1>
            <p className="text-sm text-slate-400 mt-1">
              Yörüngelere göre abonelik katmanları, birim gelir ve tutundurma oranları.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToOverview}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 transition-colors cursor-pointer"
          >
            Genel bakışa dön
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {PACKAGES.map((pkg) => {
            const mrrCompact = formatTurkishCurrencyCompact(pkg.baseMrrTry);
            return (
              <div
                key={pkg.id}
                className="rounded-2xl bg-[#120E24]/85 border border-white/[0.08] p-5 flex flex-col justify-between gap-4"
                style={{
                  backgroundImage: `radial-gradient(circle at 90% 10%, ${pkg.glowColor.replace('0.45', '0.18')}, transparent 60%)`,
                }}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold text-white">{pkg.name}</h2>
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: pkg.color }} />
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{pkg.tagline}</p>
                  <div className="mt-5">
                    <span className="font-display font-mono-num text-3xl font-bold" style={{ color: pkg.color }}>
                      {pkg.monthlyPriceTry === 0
                        ? '₺0'
                        : `₺${Math.round(pkg.monthlyPriceTry).toLocaleString('tr-TR')}`}
                    </span>
                    <span className="text-xs text-slate-400 ml-1">/ ay</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-white/[0.08] space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Aktif abone</span>
                    <span className="font-mono-num font-semibold text-white">
                      {formatTurkishInt(pkg.baseSubscribers)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Aylık gelir (MRR)</span>
                    <span className="font-mono-num font-semibold text-white">
                      {mrrCompact.value} {mrrCompact.unit}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Tutundurma</span>
                    <span className="font-mono-num font-semibold text-emerald-300">
                      %{pkg.retentionPct.toLocaleString('tr-TR')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSelectPackage(pkg.id);
                    onBackToOverview();
                  }}
                  className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-slate-950 transition-opacity hover:opacity-90 cursor-pointer"
                  style={{ background: `linear-gradient(90deg, ${pkg.gradientFrom}, ${pkg.gradientTo})` }}
                >
                  Yörüngede filtrele
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (section === 'tickets') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Destek talepleri</h1>
            <p className="text-sm text-slate-400 mt-1">Bekleyen 10 talep arasından güncel öncelikli kayıtlar.</p>
          </div>
          <button
            type="button"
            onClick={onBackToOverview}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 transition-colors cursor-pointer"
          >
            Genel bakışa dön
          </button>
        </div>

        <div className="rounded-2xl bg-[#120E24]/85 border border-white/[0.08] divide-y divide-white/[0.07]">
          {SUPPORT_TICKETS.map((ticket) => {
            const pkg = PACKAGES.find((p) => p.id === ticket.packageId);
            return (
              <div
                key={ticket.id}
                className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.03] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="font-mono-num text-slate-300">{ticket.id}</span>
                    <span>·</span>
                    <span style={{ color: pkg?.color }} className="font-semibold">
                      {pkg?.name}
                    </span>
                    <span>·</span>
                    <span>{ticket.customer}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{ticket.subject}</p>
                </div>

                <div className="flex items-center gap-4 text-xs shrink-0">
                  <span className="text-amber-300 font-medium">{ticket.status}</span>
                  <span className="text-slate-400 font-mono-num">{ticket.updatedAt}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (section === 'sql') {
    const activeQuery = SAMPLE_SQL_QUERIES[activeSqlIdx];
    const columns = Object.keys(activeQuery.rows[0] ?? {});

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">SQL sorguları</h1>
            <p className="text-sm text-slate-400 mt-1">
              PostgreSQL veritabanı üzerinden doğrudan okunan analitik sorgular.
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToOverview}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 transition-colors cursor-pointer"
          >
            Genel bakışa dön
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_SQL_QUERIES.map((q, idx) => (
            <button
              key={q.name}
              type="button"
              onClick={() => {
                setActiveSqlIdx(idx);
                setSqlRunStamp(null);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                activeSqlIdx === idx
                  ? 'bg-amber-400 text-slate-950 border-amber-300 font-semibold'
                  : 'bg-[#120E24]/85 text-slate-300 border-white/10 hover:border-white/25'
              }`}
            >
              {q.name}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-[#120E24]/90 border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Database className="w-4 h-4 text-cyan-400" />
              <span>PostgreSQL salt okunur sorgu editörü</span>
            </div>
            <button
              type="button"
              onClick={() => setSqlRunStamp(new Date().toLocaleTimeString('tr-TR'))}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:opacity-95 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              Sorguyu çalıştır
            </button>
          </div>

          <pre className="p-4 rounded-xl bg-[#080613] border border-white/[0.07] text-xs font-mono-num text-cyan-200 overflow-x-auto leading-relaxed">
            {activeQuery.sql}
          </pre>

          {sqlRunStamp && (
            <p className="text-xs text-emerald-300">Sorgu başarıyla yürütüldü · {sqlRunStamp}</p>
          )}

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-slate-400">
                  {columns.map((col) => (
                    <th key={col} className="py-2.5 px-3 font-medium">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {activeQuery.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.03]">
                    {columns.map((col) => (
                      <td key={col} className="py-2.5 px-3 font-mono-num text-slate-200">
                        {row[col as keyof typeof row]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  const triggerDownload = (format: 'CSV' | 'JSON') => {
    const content =
      format === 'JSON'
        ? JSON.stringify(SUBSCRIBERS_TABLE, null, 2)
        : [
            'id,isim,eposta,ulke,paket,mrr,durum',
            ...SUBSCRIBERS_TABLE.map(
              (r) => `${r.id},${r.name},${r.email},${r.country},${r.packageId},${r.mrr},${r.status}`
            ),
          ].join('\n');

    const blob = new Blob([content], {
      type: format === 'JSON' ? 'application/json' : 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `solea-abonelikler.${format.toLowerCase()}`;
    a.click();
    URL.revokeObjectURL(url);
    setExportedFormat(format);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Veri aktarımı</h1>
          <p className="text-sm text-slate-400 mt-1">
            Abonelik ve tahsilat verilerini raporlama formatlarında dışa aktarın.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToOverview}
          className="px-4 py-2 rounded-xl text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-400/30 hover:bg-amber-500/25 transition-colors cursor-pointer"
        >
          Genel bakışa dön
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#120E24]/85 border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">CSV tablosu indir</h2>
            <p className="text-xs text-slate-400 mt-1">
              Excel ve Google E-Tablolar ile uyumlu UTF-8 abonelik dökümü.
            </p>
          </div>
          <button
            type="button"
            onClick={() => triggerDownload('CSV')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 hover:opacity-95 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            CSV olarak indir
          </button>
        </div>

        <div className="rounded-2xl bg-[#120E24]/85 border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">JSON veri paketi</h2>
            <p className="text-xs text-slate-400 mt-1">
              API entegrasyonları ve veri ambarı aktarımı için yapısal JSON çıktısı.
            </p>
          </div>
          <button
            type="button"
            onClick={() => triggerDownload('JSON')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-400 to-violet-500 text-slate-950 hover:opacity-95 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            JSON olarak indir
          </button>
        </div>
      </div>

      {exportedFormat && (
        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200">
          <Check className="w-4 h-4 text-emerald-300" />
          solea-abonelikler.{exportedFormat.toLowerCase()} dosyası indirildi.
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 7. ANA UYGULAMA KABUĞU
// ============================================================================

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: typeof Sun;
  accent: string;
}

const PRIMARY_NAV: NavItemConfig[] = [
  { id: 'overview', label: 'Genel bakış', icon: Sun, accent: '#FBBF24' },
  { id: 'users', label: 'Kullanıcılar', icon: Users, accent: '#22D3EE' },
  { id: 'subscriptions', label: 'Abonelikler', icon: Layers, accent: '#FB7185' },
  { id: 'payments', label: 'Ödemeler', icon: CreditCard, accent: '#34D399' },
  { id: 'packages', label: 'Paketler', icon: Package, accent: '#A78BFA' },
  { id: 'tickets', label: 'Destek talepleri', icon: MessageSquare, accent: '#38BDF8' },
];

const DATA_NAV: NavItemConfig[] = [
  { id: 'sql', label: 'SQL sorguları', icon: Database, accent: '#F59E0B' },
  { id: 'export', label: 'Veri aktarımı', icon: Download, accent: '#22D3EE' },
];

export default function SoleaDashboard() {
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [draftStartDate, setDraftStartDate] = useState('2025-01-01');
  const [draftEndDate, setDraftEndDate] = useState('2026-12-11');
  const [draftPackage, setDraftPackage] = useState<PackageId>('all');
  const [draftCountry, setDraftCountry] = useState<CountryId>('all');
  const [draftPreset, setDraftPreset] = useState<PeriodPreset>('all');

  const [appliedPackage, setAppliedPackage] = useState<PackageId>('all');
  const [appliedCountry, setAppliedCountry] = useState<CountryId>('all');
  const [appliedPreset, setAppliedPreset] = useState<PeriodPreset>('all');
  const [appliedStartDate, setAppliedStartDate] = useState('2025-01-01');
  const [appliedEndDate, setAppliedEndDate] = useState('2026-12-11');

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        appliedPackage,
        appliedCountry,
        appliedPreset,
        appliedStartDate,
        appliedEndDate
      ),
    [appliedPackage, appliedCountry, appliedPreset, appliedStartDate, appliedEndDate]
  );

  const handleApplyFilters = () => {
    setAppliedPackage(draftPackage);
    setAppliedCountry(draftCountry);
    setAppliedPreset(draftPreset);
    setAppliedStartDate(draftStartDate);
    setAppliedEndDate(draftEndDate);
  };

  const handleResetFilters = () => {
    setDraftStartDate('2025-01-01');
    setDraftEndDate('2026-12-11');
    setDraftPackage('all');
    setDraftCountry('all');
    setDraftPreset('all');

    setAppliedStartDate('2025-01-01');
    setAppliedEndDate('2026-12-11');
    setAppliedPackage('all');
    setAppliedCountry('all');
    setAppliedPreset('all');
  };

  const handleSelectPackageDirect = (pkg: PackageId) => {
    setDraftPackage(pkg);
    setAppliedPackage(pkg);
  };

  const handleQuickPreset = (presetId: PeriodPreset) => {
    const preset = PERIOD_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraftPreset(presetId);
    setDraftStartDate(preset.startDate);
    setDraftEndDate(preset.endDate);

    setAppliedPreset(presetId);
    setAppliedStartDate(preset.startDate);
    setAppliedEndDate(preset.endDate);
  };

  const renderNavButton = (item: NavItemConfig) => {
    const Icon = item.icon;
    const isActive = activeNav === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          setActiveNav(item.id);
          setMobileMenuOpen(false);
        }}
        className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13.5px] font-medium transition-all duration-150 cursor-pointer whitespace-nowrap ${
          isActive
            ? 'bg-white/[0.08] text-white border border-white/[0.12]'
            : 'text-slate-400 border border-transparent hover:text-slate-100 hover:bg-white/[0.04]'
        }`}
      >
        <Icon
          className="w-4 h-4 shrink-0 transition-transform duration-150"
          style={{ color: isActive ? item.accent : '#94A3B8' }}
        />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <div className="solea-root min-h-screen bg-[#080613] text-slate-100 flex flex-col lg:flex-row relative overflow-x-hidden">
      <style>{SOLEA_ANIMATION_CSS}</style>

      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="animate-aurora absolute -top-28 right-[-8%] w-[560px] h-[560px] rounded-full blur-[130px] opacity-30"
          style={{
            background:
              'radial-gradient(circle, rgba(251,146,60,0.45) 0%, rgba(244,63,94,0.22) 45%, transparent 72%)',
          }}
        />
        <div
          className="animate-aurora absolute bottom-[-16%] left-[18%] w-[480px] h-[480px] rounded-full blur-[140px] opacity-25"
          style={{
            background:
              'radial-gradient(circle, rgba(34,211,238,0.32) 0%, rgba(139,92,246,0.22) 55%, transparent 75%)',
          }}
        />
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

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="p-2 rounded-lg bg-white/[0.05] border border-white/10 text-slate-200"
          aria-label="Menüyü aç veya kapat"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <aside
        className={`${
          mobileMenuOpen ? 'flex' : 'hidden'
        } lg:flex flex-col justify-between w-full lg:w-[252px] shrink-0 bg-[#0C091B]/95 border-b lg:border-b-0 lg:border-r border-white/[0.08] px-4 py-6 relative z-20`}
      >
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setActiveNav('overview')}
            className="hidden lg:flex items-center gap-3 px-2 text-left cursor-pointer group"
          >
            <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
              <div className="absolute inset-0 rounded-full border border-dashed border-amber-400/50 animate-orbit-fast" />
              <div className="w-6 h-6 rounded-full bg-gradient-to-br from-amber-200 via-orange-400 to-rose-500 shadow-[0_0_18px_rgba(251,146,60,0.65)] group-hover:scale-105 transition-transform" />
            </div>
            <div>
              <span className="font-display text-lg font-bold text-white tracking-tight block leading-tight">
                Solea
              </span>
              <span className="text-[11.5px] text-slate-400 block">Abonelik yönetimi</span>
            </div>
          </button>

          <nav className="space-y-1" aria-label="Ana menü">
            {PRIMARY_NAV.map(renderNavButton)}
          </nav>

          <div className="border-t border-white/[0.08] pt-4 space-y-1">
            {DATA_NAV.map(renderNavButton)}
          </div>
        </div>

        <div className="mt-8 pt-4 border-t border-white/[0.07] px-2 text-[11px] leading-relaxed text-slate-500">
          <p className="text-slate-400">Veriler PostgreSQL&apos;den canlı okunur.</p>
          <p className="mt-0.5">Ece Güneş Dağ · Veritabanı Yönetim Sistemleri</p>
        </div>
      </aside>

      <main className="flex-1 min-w-0 relative z-10 px-4 sm:px-7 lg:px-9 py-6 lg:py-7">
        <div className="max-w-[1260px] mx-auto space-y-6">
          <AnimatePresence mode="wait">
            {activeNav === 'overview' ? (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                <header className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h1 className="font-display text-3xl sm:text-[34px] font-bold text-white tracking-tight">
                      Genel bakış
                    </h1>
                    <p className="text-sm text-slate-300/85 mt-1 max-w-2xl">
                      Abonelerin paketlere dağılımı, gelir ve kullanım. Filtreler tüm sayıları,
                      yörüngeleri ve grafikleri birlikte günceller.
                    </p>
                  </div>

                  <div className="flex items-center gap-1 p-1 rounded-xl bg-[#120E24]/90 border border-white/[0.09]">
                    {PERIOD_PRESETS.map((preset) => {
                      const isActive = appliedPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleQuickPreset(preset.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                            isActive
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-semibold shadow-sm'
                              : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </header>

                <section
                  aria-label="Panel filtreleri"
                  className="rounded-2xl bg-[#120E24]/85 border border-white/[0.09] p-4"
                >
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="flex flex-col gap-1.5 min-w-[145px] flex-1 sm:flex-initial">
                      <span className="text-[11.5px] font-medium text-slate-400">Başlangıç</span>
                      <input
                        type="date"
                        value={draftStartDate}
                        onChange={(e) => setDraftStartDate(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-[#0A0716] border border-white/10 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-400/70"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 min-w-[145px] flex-1 sm:flex-initial">
                      <span className="text-[11.5px] font-medium text-slate-400">Bitiş</span>
                      <input
                        type="date"
                        value={draftEndDate}
                        onChange={(e) => setDraftEndDate(e.target.value)}
                        className="px-3 py-2 rounded-xl bg-[#0A0716] border border-white/10 text-xs font-mono-num text-slate-100 focus:outline-none focus:border-amber-400/70"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 min-w-[135px] flex-1 sm:flex-initial">
                      <span className="text-[11.5px] font-medium text-slate-400">Paket</span>
                      <select
                        value={draftPackage}
                        onChange={(e) => setDraftPackage(e.target.value as PackageId)}
                        className="px-3 py-2 rounded-xl bg-[#0A0716] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-amber-400/70"
                      >
                        <option value="all">Tümü</option>
                        {PACKAGES.map((pkg) => (
                          <option key={pkg.id} value={pkg.id}>
                            {pkg.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1.5 min-w-[165px] flex-1 sm:flex-initial">
                      <span className="text-[11.5px] font-medium text-slate-400">Ülke</span>
                      <select
                        value={draftCountry}
                        onChange={(e) => setDraftCountry(e.target.value as CountryId)}
                        className="px-3 py-2 rounded-xl bg-[#0A0716] border border-white/10 text-xs text-slate-100 focus:outline-none focus:border-amber-400/70"
                      >
                        {COUNTRIES.map((country) => (
                          <option key={country.id} value={country.id}>
                            {country.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleApplyFilters}
                        className="px-5 py-2 rounded-xl text-xs font-semibold text-slate-950 bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 hover:brightness-105 transition-all whitespace-nowrap shrink-0 cursor-pointer shadow-[0_6px_20px_-6px_rgba(251,191,36,0.65)]"
                      >
                        Uygula
                      </button>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Sıfırla
                      </button>
                    </div>
                  </div>
                </section>

                <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
                  <div className="xl:col-span-6 rounded-2xl bg-[#120E24]/70 border border-white/[0.08] p-4 sm:p-5 flex flex-col justify-center">
                    <SolarOrbitViz
                      selectedPackage={appliedPackage}
                      onSelectPackage={handleSelectPackageDirect}
                      mrrTry={metrics.mrrTry}
                      packageCounts={metrics.packageCounts}
                      packageMrr={metrics.packageMrr}
                    />
                  </div>

                  <div className="xl:col-span-6">
                    <KpiGrid metrics={metrics} onNavigate={(section) => setActiveNav(section)} />
                  </div>
                </section>

                <RevenueAnalytics
                  selectedPackage={appliedPackage}
                  onSelectPackage={handleSelectPackageDirect}
                  metrics={metrics}
                />
              </motion.div>
            ) : (
              <motion.div
                key={activeNav}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                <SecondaryViews
                  section={activeNav}
                  selectedPackage={appliedPackage}
                  onSelectPackage={handleSelectPackageDirect}
                  onBackToOverview={() => setActiveNav('overview')}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
