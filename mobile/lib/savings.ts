import type { FavoriteMeta } from '@/lib/localStore';
import { offerIsStale } from '@/lib/format';
import { getProduct, lowestOffer } from '@/lib/products';

// Tasarruf raporu (Faz 9).
// Olası tasarruf = incelediğin ürünün en düşük fiyatı − yerine seçtiğin alternatifin en düşük fiyatı.
// Varsayım: ürünler benzer ihtiyacı karşılıyor ve fiyatlar güncel. Bu "kesin kazanç" değil, olası farktır.
// Mümkünse GÜNCEL fiyatlar kullanılır; ürün katalogda yoksa seçim anındaki fiyatlar (veritabanının yazdığı).

export type SavingEntry = {
  chosenId: string;
  chosenName: string;
  referenceId: string;
  referenceName: string;
  chosenPrice: number;
  referencePrice: number;
  /** referencePrice − chosenPrice (negatifse alternatif artık daha pahalı) */
  saving: number;
  /** Güncel fiyat yerine seçim anındaki fiyat kullanıldı */
  fromSnapshot: boolean;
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
  for (const [chosenId, meta] of Object.entries(favorites)) {
    if (!meta.referenceId) continue;
    const chosen = current(chosenId);
    const reference = current(meta.referenceId);
    const chosenPrice = chosen?.price ?? meta.priceAtSave;
    const referencePrice = reference?.price ?? meta.referencePriceAtSave;
    if (chosenPrice === undefined || referencePrice === undefined) continue; // fiyat yoksa hesap yapılmaz
    entries.push({
      chosenId,
      chosenName: chosen?.name ?? 'Katalogda olmayan ürün',
      referenceId: meta.referenceId,
      referenceName: reference?.name ?? 'Katalogda olmayan ürün',
      chosenPrice,
      referencePrice,
      saving: referencePrice - chosenPrice,
      fromSnapshot: !chosen || !reference,
      // Bilgi yoksa demo say: güncel fiyat izlenimi vermemek için
      isDemo: (chosen?.isDemo ?? true) || (reference?.isDemo ?? true),
      isStale: Boolean(chosen?.isStale || reference?.isStale),
      savedAt: meta.savedAt,
    });
  }
  entries.sort((a, b) => b.saving - a.saving);
  return {
    entries,
    total: entries.reduce((sum, e) => sum + Math.max(0, e.saving), 0),
    anyDemo: entries.some((e) => e.isDemo),
    anyStale: entries.some((e) => e.isStale),
  };
}

export const SAVINGS_ASSUMPTION =
  'Olası tasarruf, incelediğin ürün ile yerine seçtiğin alternatif arasındaki fiyat farkıdır. ' +
  'Ürünler benzer ihtiyacı karşılıyorsa ve fiyatlar güncelse geçerlidir; satın alma yapıldığı anlamına gelmez.';
