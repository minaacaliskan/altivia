import type { FavoriteMeta } from '@/lib/localStore';
import { offerIsStale } from '@/lib/format';
import { getProduct, lowestOffer } from '@/lib/products';

// Tasarruf raporu (Faz 9).
// Olası tasarruf = incelediğin ürünün en düşük fiyatı − yerine seçtiğin alternatifin en düşük fiyatı.
// Varsayım: ürünler benzer ihtiyacı karşılıyor ve fiyatlar güncel. Bu "kesin kazanç" değil, olası farktır.
// Ürünlerden biri katalogda yoksa (ör. gizlenen demo ürün) seçim toplama katılmaz: kullanıcıya hangi ürün
// olduğunu gösteremediğimiz bir tutarı da göstermeyiz. Kaç seçimin atlandığı `hiddenCount` ile söylenir.

export type SavingEntry = {
  chosenId: string;
  chosenName: string;
  referenceId: string;
  referenceName: string;
  chosenPrice: number;
  referencePrice: number;
  /** referencePrice − chosenPrice (negatifse alternatif artık daha pahalı) */
  saving: number;
  /** Fiyatlardan biri demo (uydurma) */
  isDemo: boolean;
  /** Fiyatlardan biri eski ("güncel olmayabilir") */
  isStale: boolean;
  savedAt: string;
};

export type SavingsSummary = {
  entries: SavingEntry[];
  /** Yalnızca pozitif farkların toplamı */
  total: number;
  anyDemo: boolean;
  anyStale: boolean;
  /** Ürünü artık katalogda olmadığı için hesaba katılmayan seçim sayısı */
  hiddenCount: number;
};

function current(id: string) {
  const p = getProduct(id);
  if (!p) return null;
  const offer = lowestOffer(p);
  return {
    name: p.name,
    price: offer.price,
    isDemo: p.isDemo || offer.isDemo !== false,
    isStale: offerIsStale(offer),
  };
}

export function computeSavings(favorites: Record<string, FavoriteMeta>): SavingsSummary {
  const entries: SavingEntry[] = [];
  let hiddenCount = 0;
  for (const [chosenId, meta] of Object.entries(favorites)) {
    if (!meta.referenceId) continue;
    const chosen = current(chosenId);
    const reference = current(meta.referenceId);
    if (!chosen || !reference) {
      hiddenCount += 1;
      continue;
    }
    entries.push({
      chosenId,
      chosenName: chosen.name,
      referenceId: meta.referenceId,
      referenceName: reference.name,
      chosenPrice: chosen.price,
      referencePrice: reference.price,
      saving: reference.price - chosen.price,
      isDemo: chosen.isDemo || reference.isDemo,
      isStale: chosen.isStale || reference.isStale,
      savedAt: meta.savedAt,
    });
  }
  entries.sort((a, b) => b.saving - a.saving);
  return {
    entries,
    total: entries.reduce((sum, e) => sum + Math.max(0, e.saving), 0),
    anyDemo: entries.some((e) => e.isDemo),
    anyStale: entries.some((e) => e.isStale),
    hiddenCount,
  };
}

export type PriceDrop = { id: string; name: string; amount: number; isDemo: boolean };

/** Favoriye eklendiğinden beri fiyatı düşen ürünler (en çok düşen önce). Eski fiyatla "düştü" denmez. */
export function computePriceDrops(favorites: Record<string, FavoriteMeta>): PriceDrop[] {
  return Object.entries(favorites)
    .flatMap(([id, meta]) => {
      const now = current(id);
      if (!now || now.isStale || meta.priceAtSave === undefined) return [];
      const amount = Math.round(meta.priceAtSave - now.price);
      return amount >= 1 ? [{ id, name: now.name, amount, isDemo: now.isDemo }] : [];
    })
    .sort((a, b) => b.amount - a.amount);
}

export const SAVINGS_ASSUMPTION =
  'Olası tasarruf, incelediğin ürün ile yerine seçtiğin alternatif arasındaki fiyat farkıdır. ' +
  'Ürünler benzer ihtiyacı karşılıyorsa ve fiyatlar güncelse geçerlidir; satın alma yapıldığı anlamına gelmez.';
