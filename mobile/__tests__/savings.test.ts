import { computeSavings } from '@/lib/savings';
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
    fromSnapshot: false,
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

test('katalogda olmayan ürün için seçim anındaki fiyat kullanılır', () => {
  const r = computeSavings({
    silinmis: { referenceId: 'pahali', priceAtSave: 21000, savedAt },
  });
  expect(r.entries[0]).toMatchObject({ saving: 9000, fromSnapshot: true, isDemo: true });
});

test('fiyat hiç bilinmiyorsa tutar uydurulmaz', () => {
  expect(computeSavings({ silinmis: { referenceId: 'pahali', savedAt } }).entries).toEqual([]);
});

test('demo ve eski fiyat işaretleri rapora taşınır', () => {
  expect(computeSavings({ ucuz: { referenceId: 'pahali', savedAt } }).anyDemo).toBe(true);
  const live = computeSavings({ 'canli-b': { referenceId: 'canli-a', savedAt } });
  expect(live).toMatchObject({ total: 2000, anyDemo: false, anyStale: true });
});
