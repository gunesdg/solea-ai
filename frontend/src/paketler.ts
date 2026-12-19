// Paketlerin görsel kimliği (renk, yörünge yarıçapı, dönüş hızı). Sayılar ve açıklamalar
// her zaman veritabanından gelir; burada yalnızca tasarıma ait değerler vardır.

export interface PaketGorunum {
  ad: string;
  color: string;
  glowColor: string;
  gradientFrom: string;
  gradientTo: string;
  orbitRadius: number;
  speedClass: string;
  aboneBasinaNokta: number; // yörüngede her nokta kaç aboneyi temsil ediyor
}

export const PAKET_GORUNUM: Record<string, PaketGorunum> = {
  Ekip: { ad: 'Ekip', color: '#FB7185', glowColor: 'rgba(251, 113, 133, 0.45)', gradientFrom: '#FB7185', gradientTo: '#F43F5E', orbitRadius: 112, speedClass: 'animate-orbit-inner', aboneBasinaNokta: 10 },
  Pro: { ad: 'Pro', color: '#FBBF24', glowColor: 'rgba(251, 191, 36, 0.45)', gradientFrom: '#FCD34D', gradientTo: '#F59E0B', orbitRadius: 146, speedClass: 'animate-orbit-fast', aboneBasinaNokta: 10 },
  Plus: { ad: 'Plus', color: '#22D3EE', glowColor: 'rgba(34, 211, 238, 0.45)', gradientFrom: '#38BDF8', gradientTo: '#06B6D4', orbitRadius: 180, speedClass: 'animate-orbit-mid', aboneBasinaNokta: 10 },
  'Ücretsiz': { ad: 'Ücretsiz', color: '#A78BFA', glowColor: 'rgba(167, 139, 250, 0.4)', gradientFrom: '#C4B5FD', gradientTo: '#8B5CF6', orbitRadius: 214, speedClass: 'animate-orbit-slow', aboneBasinaNokta: 25 },
  'Başlangıç': { ad: 'Başlangıç', color: '#94A3B8', glowColor: 'rgba(148, 163, 184, 0.35)', gradientFrom: '#CBD5E1', gradientTo: '#64748B', orbitRadius: 0, speedClass: '', aboneBasinaNokta: 10 },
};

/** Yörünge görselinde dıştan içe sıralama yerine tasarımdaki sıra: Ekip, Pro, Plus, Ücretsiz */
export const YORUNGE_SIRASI = ['Ekip', 'Pro', 'Plus', 'Ücretsiz'];

export const paketRengi = (ad?: string | null) => (ad && PAKET_GORUNUM[ad]?.color) || '#94A3B8';
