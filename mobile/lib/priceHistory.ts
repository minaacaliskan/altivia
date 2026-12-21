import { getCatalogSource } from '@/lib/products';
import { supabase } from '@/lib/supabase';

// Son 30 günün günlük en düşük fiyatı (Faz 9). Veritabanındaki fiyat geçmişinden (offers, ekleme-yalnızca) gelir.
// "Yalnızca desteklenen kaynaklarda": fiyatı zaman içinde kaydedilen (veritabanındaki) ürünlerde gösterilir.
// Cihazdaki demo katalogda geçmiş yoktur → grafik yerine açıklama.

export type HistoryPoint = { day: string; price: number; isDemo: boolean };
export type HistoryResult =
  | { status: 'ok'; points: HistoryPoint[] }
  | { status: 'unsupported' } // bu kaynakta fiyat geçmişi tutulmuyor
  | { status: 'error' };

const TTL_MS = 10 * 60 * 1000; // aynı ürün için 10 dk tekrar sorgu yok
const cache = new Map<string, { at: number; result: HistoryResult }>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchPriceHistory(productId: string, days = 30): Promise<HistoryResult> {
  if (!supabase || getCatalogSource() !== 'supabase' || !UUID.test(productId)) {
    return { status: 'unsupported' };
  }
  const key = `${productId}:${days}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.result;
  const { data, error } = await supabase.rpc('price_history', {
    p_product_id: productId,
    p_days: days,
  });
  if (error) return { status: 'error' };
  const points: HistoryPoint[] = ((data ?? []) as Record<string, unknown>[])
    .map((r) => ({ day: String(r.day), price: Number(r.min_price), isDemo: Boolean(r.is_demo) }))
    .filter((p) => Number.isFinite(p.price) && p.price > 0);
  const result: HistoryResult = { status: 'ok', points };
  cache.set(key, { at: Date.now(), result });
  return result;
}

/** "2026-12-19" → "19 Ara" */
export function shortDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  return new Date(y, m - 1, d).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}
