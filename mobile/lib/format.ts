/** Fiyatı tr-TR biçiminde yazar: 24999 → "24.999 TL". TRY dışındaki para birimi kodla gösterilir. */
/** F/P puanı metni: "5.9", kısmi veriyle "5.9 · kısmi"; puan yoksa null. */
export function fpText(score: number | null, partial = false): string | null {
  if (score === null) return null;
  return `${score.toFixed(1)}${partial ? ' · kısmi' : ''}`;
}

export function formatPrice(value: number, currency: string = 'TRY'): string {
  const unit = currency === 'TRY' ? 'TL' : currency;
  return `${Math.round(value).toLocaleString('tr-TR')} ${unit}`;
}

/** Fiyat bu kadar saatten eskiyse "eski fiyat" sayılır (7 gün). */
export const STALE_AFTER_HOURS = 24 * 7;

export function isStale(hoursAgo: number): boolean {
  return hoursAgo >= STALE_AFTER_HOURS;
}

/**
 * Bir fiyatın durumu. Veritabanı `current_offers.is_stale`'i kaynağa göre hesaplar (canlı 24 saat, demo 7 gün,
 * son güncelleme turu hatalıysa da eski); gelmezse (çevrimdışı demo katalog) 7 gün kuralı kullanılır.
 * Demo veri hiçbir zaman "güncel" sayılmaz.
 */
export function offerIsStale(offer: { isStale?: boolean; checkedHoursAgo: number }): boolean {
  return offer.isStale ?? isStale(offer.checkedHoursAgo);
}

export function priceStatus(offer: {
  isDemo?: boolean;
  isStale?: boolean;
  checkedHoursAgo: number;
}): 'demo' | 'old' | 'live' {
  if (offer.isDemo !== false) return 'demo'; // bilinmiyorsa demo say: güncel gibi sunmaktan iyidir
  return offerIsStale(offer) ? 'old' : 'live';
}

/** "3 saat önce", "1 gün önce" gibi güncellik metni üretir. */
export function formatAge(hoursAgo: number): string {
  if (hoursAgo < 1) return 'Az önce kontrol edildi';
  if (hoursAgo < 24) return `${Math.floor(hoursAgo)} saat önce kontrol edildi`;
  return `${Math.floor(hoursAgo / 24)} gün önce kontrol edildi`;
}
