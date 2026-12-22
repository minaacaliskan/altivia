import { getCatalogSource, getProducts } from '@/lib/products';
import { supabase } from '@/lib/supabase';

const TIMEOUT_MS = 5000;

/** Ayarlar → "Veri kaynakları" listesindeki bir satır (Supabase `data_sources` görünümü). */
export type DataSource = {
  id: string;
  name: string;
  domain: string;
  /** api | affiliate | feed | demo */
  type: string;
  isDemo: boolean;
  /** Son güncelleme turu: ok | partial | error | null (hiç çalışmadı) */
  lastStatus: 'ok' | 'partial' | 'error' | null;
  lastRunAt: string | null;
  /** Bu kaynaktaki en yeni fiyatın kontrol zamanı */
  lastCheckedAt: string | null;
  offerCount: number;
  staleCount: number;
  termsUrl: string | null;
  termsCheckedOn: string | null;
};

type Row = {
  store_id: string;
  name: string;
  domain: string;
  source_type: string;
  is_demo: boolean;
  last_run_at: string | null;
  last_status: string | null;
  last_checked_at: string | null;
  offer_count: number;
  stale_count: number;
  terms_url: string | null;
  terms_checked_on: string | null;
};

function withTimeout<T>(promise: PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Zaman aşımı')), TIMEOUT_MS);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

function status(value: string | null): DataSource['lastStatus'] {
  return value === 'ok' || value === 'partial' || value === 'error' ? value : null;
}

/**
 * Veri kaynaklarını getirir. Katalog Supabase'ten geliyorsa `data_sources` görünümünden (yalnızca gereken sütunlar);
 * uygulama cihazdaki demo katalogla çalışıyorsa demo satıcılar cihazdaki veriden özetlenir.
 */
export async function loadDataSources(): Promise<DataSource[]> {
  if (!supabase || getCatalogSource() !== 'supabase') return localDemoSources();
  const res = await withTimeout(
    supabase
      .from('data_sources')
      .select(
        'store_id,name,domain,source_type,is_demo,last_run_at,last_status,last_checked_at,offer_count,stale_count,terms_url,terms_checked_on',
      )
      .order('is_demo')
      .order('name'),
  );
  if (res.error) throw res.error;
  return (res.data as Row[]).map((r) => ({
    id: r.store_id,
    name: r.name,
    domain: r.domain,
    type: r.source_type,
    isDemo: r.is_demo,
    lastStatus: status(r.last_status),
    lastRunAt: r.last_run_at,
    lastCheckedAt: r.last_checked_at,
    offerCount: Number(r.offer_count) || 0,
    staleCount: Number(r.stale_count) || 0,
    termsUrl: r.terms_url,
    termsCheckedOn: r.terms_checked_on,
  }));
}

/** Çevrimdışı/demo modda: cihazdaki demo katalogtan satıcı başına fiyat sayısı ve en yeni kontrol zamanı. */
function localDemoSources(): DataSource[] {
  const byStore = new Map<string, { count: number; stale: number; newestHours: number }>();
  for (const p of getProducts()) {
    for (const o of p.offers) {
      const s = byStore.get(o.store) ?? { count: 0, stale: 0, newestHours: Infinity };
      s.count += 1;
      if (o.checkedHoursAgo >= 24 * 7) s.stale += 1;
      s.newestHours = Math.min(s.newestHours, o.checkedHoursAgo);
      byStore.set(o.store, s);
    }
  }
  const now = Date.now();
  return [...byStore.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'tr'))
    .map(([store, s]) => ({
      id: store,
      name: store,
      domain: 'cihazdaki demo katalog',
      type: 'demo',
      isDemo: true,
      lastStatus: null,
      lastRunAt: null,
      lastCheckedAt: Number.isFinite(s.newestHours)
        ? new Date(now - s.newestHours * 3_600_000).toISOString()
        : null,
      offerCount: s.count,
      staleCount: s.stale,
      termsUrl: null,
      termsCheckedOn: null,
    }));
}

const TYPE_LABEL: Record<string, string> = {
  api: 'Resmî API',
  affiliate: 'Satış ortaklığı',
  feed: 'İzinli ürün akışı',
  manual: 'Elle kontrol edilen fiyat',
  demo: 'Demo veri',
};

export function sourceTypeLabel(type: string): string {
  return TYPE_LABEL[type] ?? type;
}

/** Fiyatın kaynağı kullanıcıya Türkçe yazılır: "manual" → "elle kontrol edildi". */
export function offerSourceLabel(source: string): string {
  return source === 'manual' ? 'elle kontrol edildi' : source;
}

/** "19 Ara 14:30" biçiminde kısa tarih-saat. */
export function formatDateTime(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString('tr-TR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
