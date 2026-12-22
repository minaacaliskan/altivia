import { computePriceDrops, computeSavings } from '@/lib/savings';
import { setCatalog } from '@/lib/products';
import type { Offer, Product } from '@/mocks/products';

const savedAt = '2026-12-21T10:00:00Z';

function product(id: string, prices: number[], extra: Partial<Offer> = {}): Product {
  return {
    id,
    name: `Ürün ${id}`,
    categoryId: 'telefon',
    summary: '',
    specs: {},
    score: null,
    scorePartial: false,
    isDemo: extra.isDemo ?? true,
    offers: prices.map((price) => ({ store: 'Mağaza', price, checkedHoursAgo: 1, ...extra })),
  };
}

beforeEach(() =>
  setCatalog({
    categories: [],
    source: 'demo',
    products: [
      product('pahali', [32000, 30000]),
      product('ucuz', [18000, 19000]),
      product('orta', [25000]),
      product('canli-a', [10000], { isDemo: false }),
      product('canli-b', [8000], { isDemo: false, isStale: true }),
    ],
  }),
);

test('tasarruf, iki ürünün en düşük fiyatları arasındaki farktır', () => {
  const r = computeSavings({ ucuz: { referenceId: 'pahali', savedAt } });
  expect(r.entries).toHaveLength(1);
  expect(r.entries[0]).toMatchObject({
    referencePrice: 30000,
    chosenPrice: 18000,
    saving: 12000,
  });
  expect(r.total).toBe(12000);
});

test('"X yerine" seçilmemiş favori hesaba girmez', () => {
  expect(computeSavings({ ucuz: { savedAt } })).toMatchObject({ entries: [], total: 0 });
});

test('artık daha pahalı olan alternatif toplamı azaltmaz', () => {
  const r = computeSavings({
    ucuz: { referenceId: 'orta', savedAt },
    pahali: { referenceId: 'orta', savedAt },
  });
  expect(r.entries.map((e) => e.saving)).toEqual([7000, -5000]);
  expect(r.total).toBe(7000);
});

test('seçilen ürün katalogda yoksa toplama katılmaz, sayısı bildirilir', () => {
  const r = computeSavings({
    silinmis: { referenceId: 'pahali', priceAtSave: 21000, referencePriceAtSave: 30000, savedAt },
    ucuz: { referenceId: 'pahali', savedAt },
  });
  expect(r.entries.map((e) => e.chosenId)).toEqual(['ucuz']);
  expect(r).toMatchObject({ total: 12000, hiddenCount: 1 });
});

test('incelenen ürün katalogda yoksa da toplama katılmaz', () => {
  const r = computeSavings({
    orta: { referenceId: 'silinmis', priceAtSave: 25000, referencePriceAtSave: 40000, savedAt },
  });
  expect(r).toMatchObject({ entries: [], total: 0, hiddenCount: 1 });
});

test('demo ve eski fiyat işaretleri rapora taşınır', () => {
  expect(computeSavings({ ucuz: { referenceId: 'pahali', savedAt } }).anyDemo).toBe(true);
  const live = computeSavings({ 'canli-b': { referenceId: 'canli-a', savedAt } });
  expect(live).toMatchObject({ total: 2000, anyDemo: false, anyStale: true });
});

test('fiyatı düşenler: yalnızca gerçekten düşen ve fiyatı güncel ürünler, en çok düşen önce', () => {
  const drops = computePriceDrops({
    ucuz: { priceAtSave: 20000, savedAt }, // 18.000 → 2.000 düştü
    pahali: { priceAtSave: 35000, savedAt }, // 30.000 → 5.000 düştü
    orta: { priceAtSave: 24000, savedAt }, // 25.000 → arttı
    'canli-a': { savedAt }, // eklenme fiyatı bilinmiyor
    'canli-b': { priceAtSave: 9000, savedAt }, // fiyat eski
  });
  expect(drops.map((d) => [d.id, d.amount])).toEqual([
    ['pahali', 5000],
    ['ucuz', 2000],
  ]);
});
