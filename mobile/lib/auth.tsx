import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { unregisterPush } from '@/lib/notifications';
import { friendlyError, isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useTheme, type ThemeMode } from '@/theme/ThemeProvider';

export type Profile = {
  default_budget: number | null;
  interest_categories: string[];
  theme: ThemeMode;
};

/** Her işlem ya başarılıdır ya da kullanıcıya gösterilecek Türkçe bir hata mesajı döner. */
export type Result = { ok: true } | { ok: false; error: string };

type AuthValue = {
  /** Kayıtlı oturum okunana kadar false (açılışta kısa süre). */
  ready: boolean;
  configured: boolean;
  user: User | null;
  profile: Profile | null;
  signIn: (email: string, password: string) => Promise<Result>;
  /** needsCode: e-posta doğrulaması açıksa true; kullanıcı e-postadaki kodu girer. */
  signUp: (email: string, password: string) => Promise<Result & { needsCode?: boolean }>;
  verifySignupCode: (email: string, code: string) => Promise<Result>;
  /** E-postaya, uygulamayı "Yeni şifre" ekranında açan bir bağlantı gönderir. */
  requestPasswordReset: (email: string) => Promise<Result>;
  /** E-postadaki bağlantıyla açılan adresten geçici oturumu kurar. */
  openRecoveryLink: (url: string) => Promise<Result>;
  setNewPassword: (newPassword: string) => Promise<Result>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<Result>;
  updateProfile: (patch: Partial<Profile>) => Promise<Result>;
};

const AuthContext = createContext<AuthValue | null>(null);
const NOT_CONFIGURED: Result = {
  ok: false,
  error: 'Hesap sistemi henüz bağlı değil (demo mod).',
};
const PROFILE_COLUMNS = 'default_budget,interest_categories,theme';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setMode } = useTheme();
  const [ready, setReady] = useState(!isSupabaseConfigured);
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState<{ userId: string; profile: Profile } | null>(null);
  const userId = session?.user.id ?? null;
  // Profil yalnızca ait olduğu kullanıcı oturumdayken görünür; çıkışta kendiliğinden boşalır.
  const profile = loaded && loaded.userId === userId ? loaded.profile : null;

  // Açılışta kayıtlı oturumu oku (otomatik giriş) ve değişiklikleri dinle.
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  // Giriş yapılınca profili yükle ve kayıtlı temayı uygula.
  useEffect(() => {
    if (!supabase || !userId) return;
    let cancelled = false;
    supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        setLoaded({ userId, profile: data as Profile });
        setMode((data as Profile).theme);
      });
    return () => {
      cancelled = true;
    };
  }, [userId, setMode]);

  const signIn = useCallback<AuthValue['signIn']>(async (email, password) => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? { ok: false, error: friendlyError(error) } : { ok: true };
  }, []);

  const signUp = useCallback<AuthValue['signUp']>(async (email, password) => {
    if (!supabase) return NOT_CONFIGURED;
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) return { ok: false, error: friendlyError(error) };
    return { ok: true, needsCode: !data.session };
  }, []);

  const verifySignupCode = useCallback<AuthValue['verifySignupCode']>(async (email, code) => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'signup',
    });
    return error ? { ok: false, error: friendlyError(error) } : { ok: true };
  }, []);

  const requestPasswordReset = useCallback<AuthValue['requestPasswordReset']>(async (email) => {
    if (!supabase) return NOT_CONFIGURED;
    // Expo Go'da exp://…/--/sifre-yenile, kendi derlememizde altivia://sifre-yenile olur.
    // Bu adres Supabase → Authentication → URL Configuration → Redirect URLs listesinde olmalı.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL('/sifre-yenile'),
    });
    return error ? { ok: false, error: friendlyError(error) } : { ok: true };
  }, []);

  const openRecoveryLink = useCallback<AuthValue['openRecoveryLink']>(async (url) => {
    if (!supabase) return NOT_CONFIGURED;
    // Supabase bilgileri adresin # (veya ?) kısmına koyar: access_token, refresh_token, type, error…
    const params = new URLSearchParams(
      [url.split('#')[1] ?? '', url.split('?')[1]?.split('#')[0] ?? ''].join('&'),
    );
    // Yedek yol: kullanıcı maildeki bağlantıyı (…/auth/v1/verify?token=…&type=recovery) yapıştırdıysa
    // içindeki tek kullanımlık anahtarla doğrudan doğrularız; yönlendirme ayarına bağlı değildir.
    if (url.includes('/auth/v1/verify')) {
      const tokenHash = params.get('token');
      if (params.get('type') !== 'recovery' || !tokenHash) {
        return {
          ok: false,
          error: 'Bu bir şifre sıfırlama bağlantısı değil. Maildeki bağlantıyı kopyala.',
        };
      }
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
      return error
        ? {
            ok: false,
            error: 'Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bağlantı iste.',
          }
        : { ok: true };
    }
    if (params.get('error') || params.get('error_code')) {
      return {
        ok: false,
        error: 'Bağlantının süresi dolmuş ya da daha önce kullanılmış. Yeni bağlantı iste.',
      };
    }
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    if (params.get('type') !== 'recovery' || !access_token || !refresh_token) {
      return {
        ok: false,
        error: 'Bu bağlantı geçerli değil. Şifremi unuttum ekranından yeni bağlantı iste.',
      };
    }
    const { error } = await supabase.auth.setSession({ access_token, refresh_token });
    return error ? { ok: false, error: friendlyError(error) } : { ok: true };
  }, []);

  const setNewPassword = useCallback<AuthValue['setNewPassword']>(async (newPassword) => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return error ? { ok: false, error: friendlyError(error) } : { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    // Önce bu cihazın push token'ını hesaptan sil: çıkış yapan hesabın bildirimleri bu telefona gelmesin.
    if (userId) await unregisterPush(userId);
    await supabase?.auth.signOut();
  }, [userId]);

  /** Auth kullanıcısını silmek service_role ister → mobilde değil, "delete-account" Edge Function'ında yapılır. */
  const deleteAccount = useCallback<AuthValue['deleteAccount']>(async () => {
    if (!supabase) return NOT_CONFIGURED;
    const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error)
      return { ok: false, error: 'Hesap silinemedi. İnternetini kontrol edip tekrar dene.' };
    await supabase.auth.signOut({ scope: 'local' });
    return { ok: true };
  }, []);

  const updateProfile = useCallback<AuthValue['updateProfile']>(
    async (patch) => {
      if (!supabase || !userId) return NOT_CONFIGURED;
      const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
      if (error) return { ok: false, error: 'Kaydedilemedi. Tekrar dene.' };
      setLoaded((prev) =>
        prev && prev.userId === userId ? { userId, profile: { ...prev.profile, ...patch } } : prev,
      );
      return { ok: true };
    },
    [userId],
  );

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      configured: isSupabaseConfigured,
      user: session?.user ?? null,
      profile,
      signIn,
      signUp,
      verifySignupCode,
      requestPasswordReset,
      openRecoveryLink,
      setNewPassword,
      signOut,
      deleteAccount,
      updateProfile,
    }),
    [
      ready,
      session,
      profile,
      signIn,
      signUp,
      verifySignupCode,
      requestPasswordReset,
      openRecoveryLink,
      setNewPassword,
      signOut,
      deleteAccount,
      updateProfile,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı.');
  return ctx;
}
