import { fpText } from '@/lib/format';
import { lowestOffer } from '@/lib/products';
import type { Product } from '@/mocks/products';

/** Hangi özellikte "büyük iyidir", hangisinde "küçük iyidir". Burada olmayan özellik vurgulanmaz. */
const HIGHER_IS_BETTER = new Set(['RAM', 'Depolama', 'Pil', 'Pil ömrü', 'Yenileme hızı']);
const LOWER_IS_BETTER = new Set(['Ağırlık']);

type Parsed = { value: number; family: string };

/**
 * "16 GB" → 16, "1 TB SSD" → 1000 (GB), "1,3 kg" → 1.3, "4800 mAh", "120 Hz", "14 saat".
 * Parantez içindeki not ("7 saat (kutuyla 28)") yok sayılır. Sayı ya da birim anlaşılmazsa null.
 */
export function parseSpec(text: string | undefined): Parsed | null {
  if (!text) return null;
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(TB|GB|MB|mAh|Hz|saat|sa|kg|g)\b/i.exec(
    text.replace(/\(.*?\)/g, ''),
  );
  if (!match) return null;
  const number = Number(match[1].replace(',', '.'));
  const unit = match[2].toLowerCase();
  if (unit === 'tb') return { value: number * 1000, family: 'gb' };
  if (unit === 'gb') return { value: number, family: 'gb' };
  if (unit === 'mb') return { value: number / 1000, family: 'gb' };
  if (unit === 'sa') return { value: number, family: 'saat' };
  if (unit === 'g') return { value: number / 1000, family: 'kg' };
  return { value: number, family: unit };
}

export type RowKind = 'price' | 'score' | 'spec';

export type CompareRow = {
  key: string;
  label: string;
  kind: RowKind;
  /** Hücrede görünecek metin (ürün sırasıyla) */
  cells: (string | null)[];
  /** En iyi değere sahip ürünlerin sırası (hepsi eşitse ya da kıyaslanamıyorsa boş) */
  best: number[];
  /** En kötü değer (artı/eksi özeti için) */
  worst: number[];
};

/** Bir satırdaki sayıları kıyaslar; en iyi ve en kötü ürün sıralarını bulur. Hepsi eşitse ikisi de boş. */
function rank(values: (number | null)[], higherIsBetter: boolean) {
  if (values.some((v) => v === null)) return { best: [], worst: [] };
  const nums = values as number[];
  const top = Math.max(...nums);
  const bottom = Math.min(...nums);
  if (top === bottom) return { best: [], worst: [] };
  const bestValue = higherIsBetter ? top : bottom;
  const worstValue = higherIsBetter ? bottom : top;
  const indexes = (target: number) =>
    nums.map((v, i) => (v === target ? i : -1)).filter((i) => i >= 0);
  return { best: indexes(bestValue), worst: indexes(worstValue) };
}

/** Karşılaştırma tablosunun satırlarını ve her satırdaki en iyi/en kötü değeri hesaplar. */
export function buildRows(
  items: Product[],
  specKeys: string[],
  formatPrice: (v: number) => string,
): CompareRow[] {
  const rows: CompareRow[] = [];

  const prices = items.map((p) => lowestOffer(p).price);
  rows.push({
    key: 'price',
    label: 'Fiyat',
    kind: 'price',
    // map(formatPrice) yazılmaz: map ikinci değer olarak sırayı verir, o da para birimi sanılır ("11.499 0").
    cells: prices.map((price) => formatPrice(price)),
    ...rank(prices, false),
  });

  for (const key of specKeys) {
    const higher = HIGHER_IS_BETTER.has(key);
    const lower = LOWER_IS_BETTER.has(key);
    const parsed = items.map((p) => parseSpec(p.specs[key]));
    const sameFamily =
      parsed.every((x) => x !== null) && new Set(parsed.map((x) => x!.family)).size === 1;
    rows.push({
      key,
      label: key,
      kind: 'spec',
      cells: items.map((p) => p.specs[key] ?? null),
      ...((higher || lower) && sameFamily
        ? rank(
            parsed.map((x) => x!.value),
            higher,
          )
        : { best: [], worst: [] }),
    });
  }

  rows.push({
    key: 'score',
    label: 'F/P puanı',
    kind: 'score',
    cells: items.map((p) => fpText(p.score, p.scorePartial)),
    ...rank(
      items.map((p) => p.score),
      true,
    ),
  });

  return rows;
}

/** Artılar/eksiler: yalnızca tablodaki gerçek farklardan türetilir (uydurma yorum yok). */
export function prosAndCons(rows: CompareRow[], itemCount: number) {
  return Array.from({ length: itemCount }, (_, i) => ({
    pros: rows.filter((r) => r.best.includes(i)).map((r) => r.label),
    cons: rows.filter((r) => r.worst.includes(i)).map((r) => r.label),
  }));
}
