import { filterProducts, getCatalogSource, lowestOffer } from '@/lib/products';
import { supabase } from '@/lib/supabase';
import type { CategoryId } from '@/mocks/products';

export const PAGE_SIZE = 20;
const TIMEOUT_MS = 5000;
/** Arama kutusuna en fazla bu kadar karakter yazılır (güvenlik kuralı: girdi sınırlı). */
export const MAX_QUERY_LENGTH = 100;

export type SortKey = 'price_asc' | 'price_desc' | 'name' | 'fp';

export const sortLabels: Record<SortKey, string> = {
  price_asc: 'Fiyat: düşükten yükseğe',
  price_desc: 'Fiyat: yüksekten düşüğe',
  name: 'Ada göre (A–Z)',
  fp: 'F/P: en iyiden başla',
};

export type SearchParams = {
  query: string;
  categoryId?: CategoryId;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  sort: SortKey;
};

/** Liste kartında gösterilen alanlar: yalnızca gereken sütunlar (performans kuralı). */
export type SearchResult = {
  id: string;
  name: string;
  brand: string | null;
  variant: string | null;
  summary: string;
  imageUrl: string | null;
  categoryId: string;
  isDemo: boolean;
  bestPrice: number;
  bestStore: string;
  /** En düşük fiyatın kaç saat önce kontrol edildiği */
  checkedHoursAgo: number;
  /** En düşük fiyat demo mu / güncel olmayabilir mi (veritabanından) */
  bestIsDemo?: boolean;
  bestIsStale?: boolean;
};

export type SearchPage = { items: SearchResult[]; hasMore: boolean };

type Row = {
  id: string;
  category_id: string;
  brand: string;
  model_name: string;
  variant: string | null;
  summary: string | null;
  image_url: string | null;
  is_demo: boolean;
  best_price: number | string;
  best_store: string;
  best_checked_at: string;
  best_is_demo: boolean | null;
  best_is_stale: boolean | null;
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

/** Aynı arama (sayfa dahil) kısa süre içinde tekrar istenirse ağa gitmeden önbellekten verilir. */
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { at: number; page: SearchPage }>();

function cacheKey(params: SearchParams, page: number) {
  return JSON.stringify([params, page]);
}

/**
 * Ürün arar. Supabase varsa `search_products` RPC'sini çağırır (parametreli, 20'şer sonuç);
 * yoksa ya da katalog demoya düştüyse aynı kuralları bellekteki demo katalogda uygular.
 * Hata olursa fırlatır; ekran hata durumunu gösterir.
 */
export async function searchProducts(params: SearchParams, page: number): Promise<SearchPage> {
  const key = cacheKey(params, page);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.page;

  const result =
    supabase && getCatalogSource() === 'supabase'
      ? await searchRemote(params, page)
      : searchDemo(params, page);

  cache.set(key, { at: Date.now(), page: result });
  return result;
}

async function searchRemote(params: SearchParams, page: number): Promise<SearchPage> {
  if (!supabase) throw new Error('Supabase bağlı değil');
  const res = await withTimeout(
    supabase.rpc('search_products', {
      q: params.query.trim().slice(0, MAX_QUERY_LENGTH) || null,
      p_category: params.categoryId ?? null,
      min_price: params.minPrice ?? null,
      max_price: params.maxPrice ?? null,
      p_brand: params.brand ?? null,
      p_sort: params.sort,
      p_page: page,
    }),
  );
  if (res.error) throw res.error;
  const rows = (res.data ?? []) as Row[];
  const now = Date.now();
  return {
    items: rows.map((r) => ({
      id: r.id,
      name: r.model_name,
      brand: r.brand,
      variant: r.variant,
      summary: r.summary ?? '',
      imageUrl: r.image_url,
      categoryId: r.category_id,
      isDemo: r.is_demo,
      bestPrice: Number(r.best_price),
      bestStore: r.best_store,
      checkedHoursAgo: Math.max(0, (now - Date.parse(r.best_checked_at)) / 3_600_000),
      bestIsDemo: r.best_is_demo ?? undefined,
      bestIsStale: r.best_is_stale ?? undefined,
    })),
    hasMore: rows.length === PAGE_SIZE,
  };
}

/** Türkçe büyük/küçük harf ve aksan farkını yok sayarak karşılaştırma için. */
function normalize(text: string) {
  return text.toLocaleLowerCase('tr-TR');
}

function searchDemo(params: SearchParams, page: number): SearchPage {
  const words = normalize(params.query).split(/\s+/).filter(Boolean);
  const matches = filterProducts({ categoryId: params.categoryId })
    .filter((p) => {
      const price = lowestOffer(p).price;
      if (params.minPrice !== undefined && price < params.minPrice) return false;
      if (params.maxPrice !== undefined && price > params.maxPrice) return false;
      const haystack = normalize(p.name);
      return words.every((w) => haystack.includes(w));
    })
    .sort((a, b) => {
      if (params.sort === 'fp') {
        const d = (b.score ?? -1) - (a.score ?? -1);
        return d !== 0 ? d : lowestOffer(a).price - lowestOffer(b).price;
      }
      if (params.sort === 'name') return a.name.localeCompare(b.name, 'tr-TR');
      const diff = lowestOffer(a).price - lowestOffer(b).price;
      return params.sort === 'price_desc' ? -diff : diff;
    });

  const start = (page - 1) * PAGE_SIZE;
  const slice = matches.slice(start, start + PAGE_SIZE);
  return {
    items: slice.map((p) => {
      const best = lowestOffer(p);
      return {
        id: p.id,
        name: p.name,
        brand: null,
        variant: null,
        summary: p.summary,
        imageUrl: null,
        categoryId: p.categoryId,
        isDemo: p.isDemo,
        bestPrice: best.price,
        bestStore: best.store,
        checkedHoursAgo: best.checkedHoursAgo,
        bestIsDemo: best.isDemo ?? true,
        bestIsStale: best.isStale,
      };
    }),
    hasMore: start + PAGE_SIZE < matches.length,
  };
}

/** Filtre penceresi için marka listesi. Demo katalogda marka bilgisi olmadığından boş döner. */
export async function listBrands(categoryId?: CategoryId): Promise<string[]> {
  if (!supabase || getCatalogSource() !== 'supabase') return [];
  const res = await withTimeout(supabase.rpc('list_brands', { p_category: categoryId ?? null }));
  if (res.error) throw res.error;
  return ((res.data ?? []) as { brand: string }[]).map((r) => r.brand);
}
