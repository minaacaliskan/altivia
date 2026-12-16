/** Fiyatı tr-TR biçiminde yazar: 24999 → "24.999 TL". */
export function formatPrice(value: number): string {
  return `${Math.round(value).toLocaleString('tr-TR')} TL`;
}

/** Fiyat bu kadar saatten eskiyse "eski fiyat" sayılır (7 gün). */
export const STALE_AFTER_HOURS = 24 * 7;

export function isStale(hoursAgo: number): boolean {
  return hoursAgo >= STALE_AFTER_HOURS;
}

/** "3 saat önce", "1 gün önce" gibi güncellik metni üretir. */
export function formatAge(hoursAgo: number): string {
  if (hoursAgo < 1) return 'Az önce kontrol edildi';
  if (hoursAgo < 24) return `${Math.floor(hoursAgo)} saat önce kontrol edildi`;
  return `${Math.floor(hoursAgo / 24)} gün önce kontrol edildi`;
}
