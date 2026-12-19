import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

// Fiyat alarmı bildirimleri (Faz 9).
// - İzin yalnızca kullanıcı alarm kurduğunda ve nedeni açıklandıktan sonra istenir.
// - Push token profiles.expo_push_token'a yazılır (RLS: yalnızca kendi satırı). Fiyat kontrolü sunucuda yapılır
//   (api/scripts/check_alerts.py) → telefon arka planda çalışmaz, pil tüketmez.
// - Expo Go (Android) SDK 53'ten beri uzaktan bildirimi desteklemiyor. Orada modül hiç yüklenmez;
//   kullanıcıya "geliştirme derlemesinde çalışır" denir, alarm yine kaydedilir ve uygulamada görünür.

export const ANDROID_CHANNEL = 'fiyat-alarmi'; // sunucu da bu kanala gönderir

type NotificationsModule = typeof import('expo-notifications');
let modulePromise: Promise<NotificationsModule | null> | null = null;

/** Bu ortamda uzaktan bildirim mümkün mü? */
export function pushSupported(): boolean {
  if (Platform.OS === 'web') return false;
  if (isRunningInExpoGo() && Platform.OS === 'android') return false;
  return true;
}

function load(): Promise<NotificationsModule | null> {
  if (!pushSupported()) return Promise.resolve(null);
  modulePromise ??= import('expo-notifications').catch(() => null);
  return modulePromise;
}

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return (
    extra?.eas?.projectId ??
    Constants.easConfig?.projectId ??
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID ??
    undefined
  );
}

export type PermissionState = 'granted' | 'undetermined' | 'denied' | 'unsupported';

export async function getPermissionState(): Promise<PermissionState> {
  const N = await load();
  if (!N) return 'unsupported';
  try {
    const p = await N.getPermissionsAsync();
    if (p.granted) return 'granted';
    return p.canAskAgain ? 'undetermined' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/** Uygulama açılışında bir kez: ön planda gelen bildirimi göster, Android kanalını oluştur. */
export async function setupNotifications(): Promise<void> {
  const N = await load();
  if (!N) return;
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await N.setNotificationChannelAsync(ANDROID_CHANNEL, {
      name: 'Fiyat alarmları',
      description: 'Favori ürünün hedef fiyatının altına düşünce haber verir',
      importance: N.AndroidImportance.HIGH,
    }).catch(() => undefined);
  }
}

/** Bildirime dokununca ürün detayını açmak için. Dönen fonksiyon dinlemeyi bırakır. */
export function onNotificationTap(handler: (productId: string) => void): () => void {
  let remove: (() => void) | undefined;
  let stopped = false;
  void load().then(async (N) => {
    if (!N || stopped) return;
    const pick = (data: unknown) => {
      const id = (data as { productId?: unknown } | undefined)?.productId;
      // Bildirim verisi de güvenilmez sayılır: yalnızca UUID biçimindeki ürün kimliği kabul edilir.
      if (typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)) handler(id);
    };
    const sub = N.addNotificationResponseReceivedListener((r) =>
      pick(r.notification.request.content.data),
    );
    remove = () => sub.remove();
    // Uygulama kapalıyken bildirime dokunarak açıldıysa
    const last = await N.getLastNotificationResponseAsync().catch(() => null);
    if (last && !stopped) pick(last.notification.request.content.data);
  });
  return () => {
    stopped = true;
    remove?.();
  };
}

export type RegisterResult =
  { ok: true } | { ok: false; reason: 'unsupported' | 'denied' | 'no-project' | 'error' };

/**
 * İzin ister (gerekirse) ve push token'ı profile yazar. `ask = false` ise izin penceresi açılmaz
 * (açılışta, izin zaten verilmişse token'ı tazelemek için).
 */
export async function registerForPush(userId: string, ask: boolean): Promise<RegisterResult> {
  const N = await load();
  if (!N || !supabase) return { ok: false, reason: 'unsupported' };
  try {
    let perm = await N.getPermissionsAsync();
    if (!perm.granted && ask && perm.canAskAgain) perm = await N.requestPermissionsAsync();
    if (!perm.granted) return { ok: false, reason: 'denied' };
    const id = projectId();
    if (!id) return { ok: false, reason: 'no-project' };
    const token = (await N.getExpoPushTokenAsync({ projectId: id })).data;
    const { error } = await supabase
      .from('profiles')
      .update({ expo_push_token: token, push_token_updated_at: new Date().toISOString() })
      .eq('id', userId);
    return error ? { ok: false, reason: 'error' } : { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

/** Çıkış yaparken: bu cihaz artık o hesabın bildirimlerini almasın. */
export async function unregisterPush(userId: string): Promise<void> {
  if (!supabase) return;
  await supabase
    .from('profiles')
    .update({ expo_push_token: null, push_token_updated_at: new Date().toISOString() })
    .eq('id', userId)
    .then(
      () => undefined,
      () => undefined,
    );
}

/** Kullanıcıya gösterilecek açıklama. */
export function pushProblemText(reason: Exclude<RegisterResult, { ok: true }>['reason']): string {
  switch (reason) {
    case 'unsupported':
      return 'Bildirimler Expo Go’da çalışmıyor; uygulamanın geliştirme sürümünde çalışır. Alarmın kaydedildi, favorilerinde görürsün.';
    case 'denied':
      return 'Bildirim izni kapalı. Telefonun Ayarlar → ALTIVIA → Bildirimler bölümünden açabilirsin. Alarmın yine kaydedildi.';
    case 'no-project':
      return 'Bildirim ayarı henüz tamamlanmadı (EAS proje kimliği yok). Alarmın kaydedildi, favorilerinde görürsün.';
    default:
      return 'Bildirim kaydı yapılamadı. İnternetini kontrol edip alarmı yeniden kaydetmeyi dene.';
  }
}
