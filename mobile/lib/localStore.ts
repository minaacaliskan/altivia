import AsyncStorage from '@react-native-async-storage/async-storage';

// Favoriler ve alarmlar için cihazdaki önbellek (Faz 9).
// Neden: İnternet yokken de favoriler ekranı dolu açılsın; çevrimdışıyken yapılan değişiklikler
// kaybolmasın, bağlantı gelince sunucuya gönderilsin.
// Güvenlik: Burada yalnızca ürün kimlikleri, fiyatlar ve hedef fiyatlar durur. Oturum/anahtar YOK
// (oturum expo-secure-store'da). Her kullanıcının önbelleği ayrı anahtarda; misafir ayrıdır.

const VERSION = 'v1';

/** Favoriye eklenen ürün hakkında saklanan bilgi. Fiyatlar TL. */
export type FavoriteMeta = {
  /** Favoriye eklendiği andaki en düşük fiyat (değişim oku ↑ ↓ için). */
  priceAtSave?: number;
  /** Bu ürün hangi ürünün yerine (alternatif olarak) seçildi? Tasarruf raporu için. */
  referenceId?: string;
  /** Seçildiği anda incelenen ürünün en düşük fiyatı. */
  referencePriceAtSave?: number;
  /** ISO tarih */
  savedAt: string;
};

/** Sunucuya henüz gönderilemeyen değişiklik (çevrimdışıyken yapıldı). */
export type PendingOp =
  | { kind: 'fav-add'; id: string; referenceId?: string }
  | { kind: 'fav-remove'; id: string }
  | { kind: 'alarm-set'; id: string; target: number }
  | { kind: 'alarm-remove'; id: string };

export type LocalSnapshot = {
  /** Eklenme sırasına göre ürün kimlikleri */
  order: string[];
  favorites: Record<string, FavoriteMeta>;
  alarms: Record<string, number>;
  pending: PendingOp[];
};

export const EMPTY_SNAPSHOT: LocalSnapshot = { order: [], favorites: {}, alarms: {}, pending: [] };

const keyFor = (scope: string) => `altivia.${VERSION}.userdata.${scope}`;

/** Bozuk ya da eski biçimli veri gelirse sessizce boş başlarız (uygulama çökmemeli). */
function parse(raw: string | null): LocalSnapshot {
  if (!raw) return EMPTY_SNAPSHOT;
  try {
    const v = JSON.parse(raw) as Partial<LocalSnapshot>;
    return {
      order: Array.isArray(v.order) ? v.order.filter((x) => typeof x === 'string') : [],
      favorites: v.favorites && typeof v.favorites === 'object' ? v.favorites : {},
      alarms: v.alarms && typeof v.alarms === 'object' ? v.alarms : {},
      pending: Array.isArray(v.pending) ? v.pending : [],
    };
  } catch {
    return EMPTY_SNAPSHOT;
  }
}

export async function loadSnapshot(scope: string): Promise<LocalSnapshot> {
  try {
    return parse(await AsyncStorage.getItem(keyFor(scope)));
  } catch {
    return EMPTY_SNAPSHOT;
  }
}

export async function saveSnapshot(scope: string, snapshot: LocalSnapshot): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(scope), JSON.stringify(snapshot));
  } catch {
    // Depolama doluysa/erişilemiyorsa uygulama bellekteki veriyle çalışmaya devam eder.
  }
}

export async function clearSnapshot(scope: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(keyFor(scope));
  } catch {
    // önemli değil
  }
}

/**
 * Yeni değişikliği kuyruğa ekler. Aynı ürünün eski bekleyen değişikliği yenisiyle anlamsızlaşıyorsa atılır
 * (ör. çevrimdışıyken ekle → çıkar: ikisini de göndermeye gerek yok, yalnızca "çıkar" kalır).
 */
export function enqueue(queue: PendingOp[], op: PendingOp): PendingOp[] {
  const group = (o: PendingOp) => (o.kind.startsWith('fav') ? 'fav' : 'alarm');
  const rest = queue.filter((o) => !(o.id === op.id && group(o) === group(op)));
  // Favoriden çıkarmak alarmı da siler (sunucuda da öyle yapılır).
  const cleaned =
    op.kind === 'fav-remove' ? rest.filter((o) => !(o.id === op.id && group(o) === 'alarm')) : rest;
  return [...cleaned, op];
}
