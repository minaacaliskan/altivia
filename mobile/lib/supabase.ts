import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

// Mobilde yalnızca URL ve "anon/publishable" anahtar bulunur (EXPO_PUBLIC_ ile başlayanlar pakete girer).
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** Yanlışlıkla service_role / secret anahtarı konulduysa uygulamayı bağlamayı reddederiz. */
function isForbiddenKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  try {
    const payload = JSON.parse(atob(key.split('.')[1] ?? ''));
    return payload?.role === 'service_role';
  } catch {
    return false;
  }
}

if (anonKey && isForbiddenKey(anonKey)) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_ANON_KEY içine gizli (service_role/secret) anahtar konmuş. Hemen kaldır ve Supabase panelinden yenile.',
  );
}

/** URL ve anahtar tanımlı değilse uygulama demo modda (sahte veriyle) çalışmaya devam eder. */
export const isSupabaseConfigured = Boolean(url && anonKey);

// SecureStore tek değerde ~2 KB sınırı koyar; oturum bundan büyük olabilir → parçalara bölünür.
const CHUNK = 1500;
const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    const count = Number(await SecureStore.getItemAsync(`${key}.n`));
    if (!count) return null;
    const parts: string[] = [];
    for (let i = 0; i < count; i++) {
      const part = await SecureStore.getItemAsync(`${key}.${i}`);
      if (part === null) return null;
      parts.push(part);
    }
    return parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    await secureStorage.removeItem(key);
    const count = Math.ceil(value.length / CHUNK);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
    }
    await SecureStore.setItemAsync(`${key}.n`, String(count));
  },
  async removeItem(key: string): Promise<void> {
    const count = Number(await SecureStore.getItemAsync(`${key}.n`));
    for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
    await SecureStore.deleteItemAsync(`${key}.n`);
  },
};

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url as string, anonKey as string, {
      auth: {
        storage: Platform.OS === 'web' ? undefined : secureStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

// Uygulama arka plana gidince oturum yenilemeyi durdur, dönünce başlat (pil + doğruluk).
if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** Supabase hata kodlarını sade Türkçe mesaja çevirir. Ham hata metni kullanıcıya gösterilmez. */
export function friendlyError(error: unknown): string {
  const e = error as { code?: string; message?: string; name?: string } | null;
  const code = e?.code ?? '';
  const msg = (e?.message ?? '').toLowerCase();
  if (code === 'invalid_credentials') return 'E-posta veya şifre hatalı.';
  if (code === 'user_already_exists' || code === 'email_exists')
    return 'Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.';
  if (code === 'same_password') return 'Yeni şifre eskisiyle aynı olamaz.';
  if (code === 'weak_password')
    return 'Şifre çok zayıf. En az 10 karakter, 1 büyük harf ve 1 rakam kullan.';
  if (code === 'email_not_confirmed')
    return 'E-postanı henüz doğrulamadın. Gelen kutundaki kodu gir.';
  if (code === 'otp_expired' || msg.includes('token has expired') || msg.includes('invalid'))
    return 'Kod yanlış ya da süresi dolmuş. Yeni kod iste.';
  if (code.startsWith('over_') || msg.includes('rate limit'))
    return 'Çok fazla deneme yaptın. Birkaç dakika sonra tekrar dene.';
  if (e?.name === 'AuthRetryableFetchError' || msg.includes('network') || msg.includes('fetch'))
    return 'İnternet bağlantını kontrol edip tekrar dene.';
  return 'Bir sorun oluştu. Biraz sonra tekrar dene.';
}
