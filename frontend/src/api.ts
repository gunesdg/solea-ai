// Flask API ile konuşan küçük yardımcılar. Tüm veriler SQL Server'dan canlı gelir.

export class ApiHatasi extends Error {
  baglanti: boolean;
  constructor(mesaj: string, baglanti = false) {
    super(mesaj);
    this.baglanti = baglanti;
  }
}

function adres(yol: string, params?: Record<string, unknown>) {
  const q = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') q.set(k, String(v));
  });
  const s = q.toString();
  return s ? `${yol}?${s}` : yol;
}

async function istek<T>(yol: string, secenek: RequestInit = {}): Promise<T> {
  let yanit: Response;
  try {
    yanit = await fetch(yol, {
      ...secenek,
      headers: { 'Content-Type': 'application/json', ...(secenek.headers ?? {}) },
    });
  } catch {
    throw new ApiHatasi('Sunucuya ulaşılamadı. Uygulamanın (python app.py) çalıştığından emin olun.', true);
  }
  const veri = await yanit.json().catch(() => ({}));
  if (!yanit.ok) throw new ApiHatasi(veri.hata ?? `İstek başarısız oldu (HTTP ${yanit.status}).`, !!veri.baglanti);
  return veri as T;
}

export const api = {
  get: <T = any>(yol: string, params?: Record<string, unknown>) => istek<T>(adres(yol, params)),
  post: <T = any>(yol: string, govde: Record<string, unknown> = {}) =>
    istek<T>(yol, { method: 'POST', body: JSON.stringify(govde) }),
  del: <T = any>(yol: string) => istek<T>(yol, { method: 'DELETE' }),
  adres,
};
