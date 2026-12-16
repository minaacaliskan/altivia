import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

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
  requestPasswordReset: (email: string) => Promise<Result>;
  resetPassword: (email: string, code: string, newPassword: string) => Promise<Result>;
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
  const [profile, setProfile] = useState<Profile | null>(null);
  const userId = session?.user.id ?? null;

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

  // Giriş yapılınca profili yükle ve kayıtlı temayı uygula; çıkışta temizle.
  useEffect(() => {
    if (!supabase || !userId) {
      setProfile(null);
      return;
    }
    let cancelled = false;
    supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data) return;
        setProfile(data as Profile);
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
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    return error ? { ok: false, error: friendlyError(error) } : { ok: true };
  }, []);

  const resetPassword = useCallback<AuthValue['resetPassword']>(
    async (email, code, newPassword) => {
      if (!supabase) return NOT_CONFIGURED;
      const verified = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'recovery',
      });
      if (verified.error) return { ok: false, error: friendlyError(verified.error) };
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      return error ? { ok: false, error: friendlyError(error) } : { ok: true };
    },
    [],
  );

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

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
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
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
      resetPassword,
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
      resetPassword,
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
