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
import { useAuth, type Result } from '@/lib/auth';
import { spacing } from '@/theme/theme';

type Mode = 'giris' | 'kayit';
/** form: e-posta + şifre · kayitKodu: e-postadaki doğrulama kodu · sifreIste: e-posta iste · sifreKodu: kod + yeni şifre */
type Step = 'form' | 'kayitKodu' | 'sifreIste' | 'sifreKodu';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_PATTERN = /^\d{6,10}$/;

const passwordRules = [
  { label: 'En az 10 karakter', test: (p: string) => p.length >= 10 },
  { label: 'En az 1 büyük harf', test: (p: string) => /[A-ZÇĞİÖŞÜ]/.test(p) },
  { label: 'En az 1 rakam', test: (p: string) => /\d/.test(p) },
];

export default function AuthScreen() {
  const router = useRouter();
  const { showToast } = useToast();
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('giris');
  const [step, setStep] = useState<Step>('form');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [codeError, setCodeError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();

  const clearErrors = () => {
    setEmailError(undefined);
    setPasswordError(undefined);
    setCodeError(undefined);
    setFormError(undefined);
  };

  const validateEmail = () => {
    const ok = EMAIL_PATTERN.test(email.trim());
    setEmailError(ok ? undefined : 'Geçerli bir e-posta yaz. Örn. ornek@mail.com');
    return ok;
  };
  const validateNewPassword = () => {
    const ok = passwordRules.every((r) => r.test(password));
    setPasswordError(ok ? undefined : 'Şifre aşağıdaki kuralları sağlamalı.');
    return ok;
  };
  const validateCode = () => {
    const ok = CODE_PATTERN.test(code.trim());
    setCodeError(ok ? undefined : 'E-postana gelen kodu yaz (sadece rakam).');
    return ok;
  };

  /** İşlemi çalıştırır; hata varsa ekranda gösterir, başarılıysa onSuccess'i çağırır. */
  const run = async (action: () => Promise<Result>, onSuccess: () => void) => {
    setBusy(true);
    setFormError(undefined);
    try {
      const result = await action();
      if (result.ok) onSuccess();
      else setFormError(result.error);
    } finally {
      setBusy(false);
    }
  };

  const welcome = (message: string) => {
    showToast(message);
    router.replace('/');
  };

  const submitForm = () => {
    clearErrors();
    const emailOk = validateEmail();
    if (mode === 'giris') {
      const passOk = password.length > 0;
      setPasswordError(passOk ? undefined : 'Şifreni yaz.');
      if (!emailOk || !passOk) return;
      void run(
        () => auth.signIn(email, password),
        () => welcome('Giriş yapıldı'),
      );
      return;
    }
    const passOk = validateNewPassword();
    if (!emailOk || !passOk) return;
    void run(
      async () => {
        const res = await auth.signUp(email, password);
        if (res.ok && res.needsCode) setStep('kayitKodu');
        else if (res.ok) welcome('Hesabın oluşturuldu');
        return res.ok ? { ok: true } : res;
      },
      () => undefined,
    );
  };

  const submitSignupCode = () => {
    clearErrors();
    if (!validateCode()) return;
    void run(
      () => auth.verifySignupCode(email, code),
      () => welcome('Hesabın oluşturuldu'),
    );
  };

  const submitResetRequest = () => {
    clearErrors();
    if (!validateEmail()) return;
    void run(
      () => auth.requestPasswordReset(email),
      () => {
        setCode('');
        setPassword('');
        setStep('sifreKodu');
      },
    );
  };

  const submitReset = () => {
    clearErrors();
    const codeOk = validateCode();
    const passOk = validateNewPassword();
    if (!codeOk || !passOk) return;
    void run(
      () => auth.resetPassword(email, code, password),
      () => welcome('Şifren değişti, giriş yapıldı'),
    );
  };

  const goBackToForm = () => {
    clearErrors();
    setCode('');
    setStep('form');
  };

  const emailInput = (editable = true) => (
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
      editable={editable}
      error={emailError}
    />
  );

  const codeInput = (
    <Input
      label="E-postadaki kod"
      value={code}
      onChangeText={setCode}
      placeholder="Örn. 123456"
      keyboardType="number-pad"
      autoComplete="one-time-code"
      maxLength={10}
      error={codeError}
    />
  );

  const newPasswordBlock = (
    <>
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
    </>
  );

  const errorText = formError ? (
    <Text variant="bodySmall" color="danger" accessibilityRole="alert">
      {formError}
    </Text>
  ) : null;

  if (!auth.configured) {
    return (
      <Screen title="Hoş geldin" showBack>
        <Text>Hesap sistemi henüz bağlı değil, bu yüzden uygulama demo modda çalışıyor.</Text>
        <Button label="Üye olmadan gez" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  if (step === 'kayitKodu') {
    return (
      <Screen title="E-postanı doğrula" showBack>
        <Text color="textMuted">
          {email.trim()} adresine bir doğrulama kodu gönderdik. Kodu aşağıya yaz.
        </Text>
        {codeInput}
        {errorText}
        <Button label={busy ? 'Bekle…' : 'Doğrula'} onPress={submitSignupCode} disabled={busy} />
        <Button label="Geri dön" variant="ghost" onPress={goBackToForm} />
      </Screen>
    );
  }

  if (step === 'sifreIste') {
    return (
      <Screen title="Şifremi unuttum" showBack>
        <Text color="textMuted">
          E-postanı yaz, sana şifreni yenilemek için bir kod gönderelim.
        </Text>
        {emailInput()}
        {errorText}
        <Button
          label={busy ? 'Bekle…' : 'Kod gönder'}
          onPress={submitResetRequest}
          disabled={busy}
        />
        <Button label="Geri dön" variant="ghost" onPress={goBackToForm} />
      </Screen>
    );
  }

  if (step === 'sifreKodu') {
    return (
      <Screen title="Yeni şifre belirle" showBack>
        <Text color="textMuted">
          Hesap bu e-postaya aitse bir kod gönderdik. Kodu ve yeni şifreni yaz.
        </Text>
        {codeInput}
        {newPasswordBlock}
        {errorText}
        <Button
          label={busy ? 'Bekle…' : 'Şifreyi değiştir'}
          onPress={submitReset}
          disabled={busy}
        />
        <Button label="Geri dön" variant="ghost" onPress={goBackToForm} />
      </Screen>
    );
  }

  return (
    <Screen title="Hoş geldin" showBack>
      <View style={styles.row}>
        <Chip
          label="Giriş yap"
          selected={mode === 'giris'}
          onPress={() => {
            clearErrors();
            setMode('giris');
          }}
        />
        <Chip
          label="Kayıt ol"
          selected={mode === 'kayit'}
          onPress={() => {
            clearErrors();
            setMode('kayit');
          }}
        />
      </View>

      {emailInput()}
      {mode === 'giris' ? (
        <Input
          label="Şifre"
          value={password}
          onChangeText={setPassword}
          placeholder="Şifren"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          maxLength={72}
          error={passwordError}
        />
      ) : (
        <>
          <Input
            label="Şifre"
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
          <Text variant="caption" color="textMuted">
            Yalnızca e-postanı saklarız. İstediğin zaman Profil ekranından hesabını silebilirsin
            (KVKK).
          </Text>
        </>
      )}

      {errorText}
      <Button
        label={busy ? 'Bekle…' : mode === 'giris' ? 'Giriş yap' : 'Kayıt ol'}
        onPress={submitForm}
        disabled={busy}
      />
      {mode === 'giris' ? (
        <Button
          label="Şifremi unuttum"
          variant="ghost"
          onPress={() => {
            clearErrors();
            setStep('sifreIste');
          }}
        />
      ) : null}
      <Button
        label="Şimdilik üye olmadan gez"
        variant="ghost"
        onPress={() => router.replace('/')}
      />
    </Screen>
  );
}

function PasswordRules({ password }: { password: string }) {
  return (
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
            <Icon name={ok ? 'check' : 'chevron'} size={16} color={ok ? 'saving' : 'textMuted'} />
            <Text variant="bodySmall" color={ok ? 'saving' : 'textMuted'}>
              {r.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  rules: { gap: spacing.xs },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
