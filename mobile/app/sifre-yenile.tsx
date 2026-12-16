import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { PasswordRules, isStrongPassword } from '@/components/PasswordRules';
import { Screen } from '@/components/Screen';
import { Skeleton } from '@/components/Skeleton';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';

type Phase = 'kontrol' | 'form' | 'hata';

/**
 * "Şifremi unuttum" e-postasındaki bağlantı uygulamayı bu ekranda açar.
 * Bağlantıdaki geçici oturum kurulur, kullanıcı yeni şifresini belirler.
 */
export default function ResetPasswordScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const { openRecoveryLink, setNewPassword } = useAuth();
  const linkingUrl = Linking.useLinkingURL();
  // Yapıştırılan bağlantı (giriş ekranındaki yedek yol) varsa önce o kullanılır.
  const { link } = useLocalSearchParams<{ link?: string }>();
  const url = link || linkingUrl;
  const [phase, setPhase] = useState<Phase>('kontrol');
  const [linkError, setLinkError] = useState<string | undefined>();
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    openRecoveryLink(url).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setPhase('form');
      } else {
        setLinkError(res.error);
        setPhase('hata');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [url, openRecoveryLink]);

  const submit = async () => {
    setFormError(undefined);
    if (!isStrongPassword(password)) {
      setPasswordError('Şifre aşağıdaki kuralları sağlamalı.');
      return;
    }
    setPasswordError(undefined);
    setBusy(true);
    const res = await setNewPassword(password);
    setBusy(false);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }
    showToast('Şifren değişti, giriş yapıldı');
    router.replace('/');
  };

  if (phase === 'hata' || !url) {
    return (
      <Screen title="Bağlantı açılamadı" showBack>
        <Text accessibilityRole="alert">
          {linkError ?? 'Bu ekran, “Şifremi unuttum” e-postasındaki bağlantıyla açılır.'}
        </Text>
        <Button label="Yeni bağlantı iste" onPress={() => router.replace('/giris')} />
      </Screen>
    );
  }

  if (phase === 'kontrol') {
    return (
      <Screen title="Yeni şifre belirle" showBack>
        <Text color="textMuted">Bağlantın kontrol ediliyor…</Text>
        <Skeleton height={56} />
        <Skeleton height={48} />
      </Screen>
    );
  }

  return (
    <Screen title="Yeni şifre belirle" showBack>
      <Input
        label="Yeni şifre"
        value={password}
        onChangeText={setPassword}
        placeholder="En az 10 karakter"
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        maxLength={72}
        error={passwordError}
      />
      <PasswordRules password={password} />
      {formError ? (
        <Text variant="bodySmall" color="danger" accessibilityRole="alert">
          {formError}
        </Text>
      ) : null}
      <Button label={busy ? 'Bekle…' : 'Şifreyi kaydet'} onPress={submit} disabled={busy} />
    </Screen>
  );
}
