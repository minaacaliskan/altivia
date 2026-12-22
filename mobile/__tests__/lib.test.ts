import AsyncStorage from '@react-native-async-storage/async-storage';

import { buildChipLabels } from '@/lib/analyze';
import { buildRows, parseSpec, prosAndCons } from '@/lib/compare';
import { formatPrice } from '@/lib/format';
import { isSafeStoreUrl } from '@/lib/links';
import { EMPTY_SNAPSHOT, enqueue, loadSnapshot, saveSnapshot } from '@/lib/localStore';
import type { Product } from '@/mocks/products';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('satıcı bağlantısı güvenliği', () => {
  test('yalnızca https ve kullanıcı bilgisi olmayan adres açılır', () => {
    expect(isSafeStoreUrl('https://magaza.example/urun/1')).toBe(true);
  });
  test.each([
    undefined,
    '',
    'magaza.example',
    'http://magaza.example',
    'javascript:alert(1)',
    'file:///etc/passwd',
    'https://gercek.example@sahte.example/urun',
  ])('%p reddedilir', (url) => expect(isSafeStoreUrl(url)).toBe(false));
});

describe('karşılaştırma', () => {
  test.each([
    ['16 GB', 16, 'gb'],
    ['1 TB SSD', 1000, 'gb'],
    ['1,3 kg', 1.3, 'kg'],
    ['900 g', 0.9, 'kg'],
    ['7 saat (kutuyla 28)', 7, 'saat'],
  ])('%p okunur', (text, value, family) => expect(parseSpec(text)).toEqual({ value, family }));

  test('anlaşılmayan özellik tahmin edilmez', () => {
    expect(parseSpec('Çok iyi')).toBeNull();
    expect(parseSpec(undefined)).toBeNull();
  });

  const make = (price: number, specs: Record<string, string>, score: number | null): Product => ({
    id: String(price),
    name: 'Ü',
    categoryId: 'laptop',
    summary: '',
    specs,
    score,
    scorePartial: false,
    isDemo: true,
    offers: [{ store: 'M', price, checkedHoursAgo: 1 }],
  });

  test('en iyi değerler doğru yönde işaretlenir', () => {
    const rows = buildRows(
      [
        make(20000, { RAM: '8 GB', Ağırlık: '1,3 kg' }, 6),
        make(25000, { RAM: '16 GB', Ağırlık: '1,8 kg' }, 6),
      ],
      ['RAM', 'Ağırlık'],
      formatPrice,
    );
    expect(rows[0].cells).toEqual(['20.000 TL', '25.000 TL']);
    const best = Object.fromEntries(rows.map((r) => [r.key, r.best]));
    expect(best).toEqual({ price: [0], RAM: [1], Ağırlık: [0], score: [] });
    expect(prosAndCons(rows, 2)).toEqual([
      { pros: ['Fiyat', 'Ağırlık'], cons: ['RAM'] },
      { pros: ['RAM'], cons: ['Fiyat', 'Ağırlık'] },
    ]);
  });

  test('bir üründe bilgi yoksa o satırda kazanan ilan edilmez', () => {
    const rows = buildRows([make(1, { RAM: '8 GB' }, 5), make(2, {}, null)], ['RAM'], formatPrice);
    expect(rows.find((r) => r.key === 'RAM')).toMatchObject({ cells: ['8 GB', null], best: [] });
    expect(rows.find((r) => r.key === 'score')?.best).toEqual([]);
  });
});

describe('çevrimdışı kuyruk ve önbellek', () => {
  test('aynı ürünün eski değişikliği atılır, diğerleri kalır', () => {
    let q = enqueue([], { kind: 'fav-add', id: 'a' });
    q = enqueue(q, { kind: 'fav-add', id: 'b' });
    q = enqueue(q, { kind: 'alarm-set', id: 'a', target: 100 });
    expect(enqueue(q, { kind: 'alarm-set', id: 'a', target: 90 })).toEqual([
      { kind: 'fav-add', id: 'a' },
      { kind: 'fav-add', id: 'b' },
      { kind: 'alarm-set', id: 'a', target: 90 },
    ]);
    // Favoriden çıkarmak bekleyen alarmı da siler
    expect(enqueue(q, { kind: 'fav-remove', id: 'a' })).toEqual([
      { kind: 'fav-add', id: 'b' },
      { kind: 'fav-remove', id: 'a' },
    ]);
  });

  test('her kullanıcının önbelleği ayrıdır', async () => {
    const snap = { ...EMPTY_SNAPSHOT, order: ['a'], alarms: { a: 100 } };
    await saveSnapshot('kullanici-1', snap);
    expect(await loadSnapshot('kullanici-1')).toEqual(snap);
    expect(await loadSnapshot('kullanici-2')).toEqual(EMPTY_SNAPSHOT);
  });

  test('bozuk önbellek uygulamayı çökertmez', async () => {
    await AsyncStorage.setItem('altivia.v1.userdata.bozuk', '{yarım');
    expect(await loadSnapshot('bozuk')).toEqual(EMPTY_SNAPSHOT);
  });
});

test('aynı kelime hem amaç hem özellikse etiket bir kez gösterilir', () => {
  const labels = buildChipLabels({
    category: 'telefon',
    budget_min: null,
    budget_max: 30000,
    purposes: ['kamera'],
    must_have: ['kamera', '5G'],
    exclude: ['oyun'],
    currency: 'TRY',
    reference_product: null,
  }).map((l) => l.text);
  expect(labels.slice(1)).toEqual(['≤ 30.000 TL', 'kamera', '5G', 'oyun yok']);
});
