import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Input } from '@/components/Input';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { spacing } from '@/theme/theme';

type Mode = 'giris' | 'kayit';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const passwordRules = [
  { label: 'En az 10 karakter', test: (p: string) => p.length >= 10 },
  { label: 'En az 1 büyük harf', test: (p: string) => /[A-ZÇĞİÖŞÜ]/.test(p) },
  { label: 'En az 1 rakam', test: (p: string) => /\d/.test(p) },
];

export default function AuthScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const [mode, setMode] = useState<Mode>('giris');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const submit = () => {
    const emailOk = EMAIL_PATTERN.test(email.trim());
    const passOk =
      mode === 'giris' ? password.length > 0 : passwordRules.every((r) => r.test(password));
    setEmailError(emailOk ? undefined : 'Geçerli bir e-posta yaz. Örn. ornek@mail.com');
    setPasswordError(
      passOk
        ? undefined
        : mode === 'giris'
          ? 'Şifreni yaz.'
          : 'Şifre aşağıdaki kuralları sağlamalı.',
    );
    if (!emailOk || !passOk) return;
    // Gerçek giriş/kayıt Faz 4'te Supabase Auth ile bağlanacak. Şifre hiçbir yere kaydedilmez.
    showToast('Demo: giriş Faz 4’te çalışacak');
    router.replace('/');
  };

  return (
    <Screen title="Hoş geldin" showBack>
      <View style={styles.row}>
        <Chip label="Giriş yap" selected={mode === 'giris'} onPress={() => setMode('giris')} />
        <Chip label="Kayıt ol" selected={mode === 'kayit'} onPress={() => setMode('kayit')} />
      </View>

      <Input
        label="E-posta"
        value={email}
        onChangeText={setEmail}
        placeholder="ornek@mail.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        maxLength={254}
        error={emailError}
      />
      <Input
        label="Şifre"
        value={password}
        onChangeText={setPassword}
        placeholder="En az 10 karakter"
        secureTextEntry
        autoCapitalize="none"
        autoComplete={mode === 'giris' ? 'current-password' : 'new-password'}
        maxLength={72}
        error={passwordError}
      />

      {mode === 'kayit' ? (
        <View style={styles.rules} accessibilityLabel="Şifre kuralları">
          {passwordRules.map((r) => {
            const ok = r.test(password);
            return (
              <View
                key={r.label}
                style={styles.rule}
                accessible
                accessibilityLabel={`${r.label}: ${ok ? 'sağlandı' : 'sağlanmadı'}`}
              >
                <Icon
                  name={ok ? 'check' : 'chevron'}
                  size={16}
                  color={ok ? 'saving' : 'textMuted'}
                />
                <Text variant="bodySmall" color={ok ? 'saving' : 'textMuted'}>
                  {r.label}
                </Text>
              </View>
            );
          })}
          <Text variant="caption" color="textMuted">
            Yalnızca e-postanı saklarız. İstediğin zaman Profil ekranından hesabını silebilirsin
            (KVKK).
          </Text>
        </View>
      ) : null}

      <Button label={mode === 'giris' ? 'Giriş yap' : 'Kayıt ol'} onPress={submit} />
      <Button
        label="Şimdilik üye olmadan gez"
        variant="ghost"
        onPress={() => router.replace('/')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  rules: { gap: spacing.xs },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
