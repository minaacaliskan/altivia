import {
  formatAge,
  formatPrice,
  fpText,
  isStale,
  offerIsStale,
  priceStatus,
  STALE_AFTER_HOURS,
} from '@/lib/format';

describe('fiyat biçimi', () => {
  test.each([
    [24999, '24.999 TL'],
    [999, '999 TL'],
    [1250000, '1.250.000 TL'],
    [0, '0 TL'],
    [1999.5, '2.000 TL'],
  ])('%p → %p', (value, expected) => expect(formatPrice(value)).toBe(expected));

  test('TL dışındaki para birimi koduyla yazılır', () =>
    expect(formatPrice(1500, 'EUR')).toBe('1.500 EUR'));
});

test('F/P puanı: tek ondalık, kısmi işareti, puan yoksa null', () => {
  expect(fpText(5.94)).toBe('5.9');
  expect(fpText(6, true)).toBe('6.0 · kısmi');
  expect(fpText(null)).toBeNull();
});

describe('fiyatın güncelliği', () => {
  test('7 gün sınırı', () => {
    expect(isStale(STALE_AFTER_HOURS - 1)).toBe(false);
    expect(isStale(STALE_AFTER_HOURS)).toBe(true);
  });

  test('veritabanının işareti 7 gün kuralından önce gelir', () => {
    expect(offerIsStale({ isStale: true, checkedHoursAgo: 1 })).toBe(true);
    expect(offerIsStale({ isStale: false, checkedHoursAgo: 999 })).toBe(false);
    expect(offerIsStale({ checkedHoursAgo: 999 })).toBe(true);
  });

  test('demo ya da kaynağı bilinmeyen fiyat asla "güncel" sayılmaz', () => {
    expect(priceStatus({ isDemo: true, isStale: false, checkedHoursAgo: 0 })).toBe('demo');
    expect(priceStatus({ checkedHoursAgo: 0 })).toBe('demo');
    expect(priceStatus({ isDemo: false, checkedHoursAgo: 1 })).toBe('live');
    expect(priceStatus({ isDemo: false, isStale: true, checkedHoursAgo: 1 })).toBe('old');
  });

  test.each([
    [0.5, 'Az önce kontrol edildi'],
    [3.9, '3 saat önce kontrol edildi'],
    [24, '1 gün önce kontrol edildi'],
    [220, '9 gün önce kontrol edildi'],
  ])('%p saat → %p', (hours, expected) => expect(formatAge(hours)).toBe(expected));
});
