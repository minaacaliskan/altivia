import {
  categories as mockCategories,
  type Category,
  type CategoryId,
  type Offer,
  type Product,
} from '@/mocks/products';
import { supabase } from '@/lib/supabase';

const PAGE_SIZE = 20;
const TIMEOUT_MS = 5000;

type ProductRow = {
  id: string;
  category_id: string;
  brand: string;
  model_name: string;
  variant: string | null;
  summary: string | null;
  specs: Record<string, string> | null;
  is_demo: boolean;
  fp_score: number | string | null;
  fp_partial: boolean | null;
};
type OfferRow = {
  product_id: string;
  store_name: string;
  price: number | string;
  currency: string;
  url: string;
  checked_at: string;
  source: string;
  is_demo: boolean;
  is_stale: boolean;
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

/**
 * Katalogu Supabase'ten çeker: yalnızca gereken sütunlar, 20'şer sayfa.
 * Ürün + fiyatlar 2 sorguda gelir (ürün başına ayrı sorgu yok).
 */
export async function loadCatalog(): Promise<{ categories: Category[]; products: Product[] }> {
  if (!supabase) throw new Error('Supabase bağlı değil');
  const db = supabase;

  const catRes = await withTimeout(db.from('categories').select('id,name,spec_schema'));
  if (catRes.error) throw catRes.error;
  const order = mockCategories.map((c) => c.id as string);
  const categories: Category[] = (
    catRes.data as { id: string; name: string; spec_schema: { keys?: string[] } | null }[]
  )
    .map((c) => ({ id: c.id as CategoryId, name: c.name, specKeys: c.spec_schema?.keys ?? [] }))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));

  const rows: ProductRow[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const res = await withTimeout(
      db
        .from('products')
        .select('id,category_id,brand,model_name,variant,summary,specs,is_demo,fp_score,fp_partial')
        .order('model_name')
        .order('id')
        .range(from, from + PAGE_SIZE - 1),
    );
    if (res.error) throw res.error;
    rows.push(...(res.data as ProductRow[]));
    if (res.data.length < PAGE_SIZE) break;
  }

  const offerRes = await withTimeout(
    db
      .from('current_offers')
      .select('product_id,store_name,price,currency,url,checked_at,source,is_demo,is_stale'),
  );
  if (offerRes.error) throw offerRes.error;
  const offersByProduct = new Map<string, Offer[]>();
  const now = Date.now();
  for (const o of offerRes.data as OfferRow[]) {
    const list = offersByProduct.get(o.product_id) ?? [];
    list.push({
      store: o.store_name,
      price: Number(o.price),
      checkedHoursAgo: Math.max(0, (now - Date.parse(o.checked_at)) / 3_600_000),
      url: o.url,
      currency: o.currency,
      source: o.source,
      isDemo: o.is_demo,
      isStale: o.is_stale,
    });
    offersByProduct.set(o.product_id, list);
  }

  const products: Product[] = rows
    .filter((r) => (offersByProduct.get(r.id)?.length ?? 0) > 0) // fiyatı olmayan ürün gösterilmez
    .map((r) => ({
      id: r.id,
      name: r.model_name,
      brand: r.brand,
      variant: r.variant ?? undefined,
      categoryId: r.category_id as CategoryId,
      summary: r.summary ?? '',
      specs: r.specs ?? {},
      // Puan sunucuda formülle hesaplanır (api/scripts/score_products.py); yoksa gösterilmez.
      score: r.fp_score === null || r.fp_score === undefined ? null : Number(r.fp_score),
      scorePartial: r.fp_partial === true,
      offers: offersByProduct.get(r.id) as Offer[],
      isDemo: r.is_demo,
    }));

  if (products.length === 0) throw new Error('Katalog boş');
  // Ürünü olmayan kategori listelenmez (ör. demo ürünler gizlenince boş kalanlar).
  const used = new Set(products.map((p) => p.categoryId));
  return { categories: categories.filter((c) => used.has(c.id)), products };
}
