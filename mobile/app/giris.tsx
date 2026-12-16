import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Input } from '@/components/Input';
import { PasswordRules, passwordRules } from '@/components/PasswordRules';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { useAuth, type Result } from '@/lib/auth';
import { spacing } from '@/theme/theme';

type Mode = 'giris' | 'kayit';
/** form: e-posta + şifre · kayitKodu: e-postadaki doğrulama kodu · sifreIste: e-posta iste · sifreGonderildi: bağlantı gönderildi */
type Step = 'form' | 'kayitKodu' | 'sifreIste' | 'sifreGonderildi';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_PATTERN = /^\d{6,10}$/;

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
  const [pastedLink, setPastedLink] = useState('');
  const [linkError, setLinkError] = useState<string | undefined>();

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
      () => setStep('sifreGonderildi'),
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
          E-postanı yaz, sana şifreni yenilemek için bir bağlantı gönderelim.
        </Text>
        {emailInput()}
        {errorText}
        <Button
          label={busy ? 'Bekle…' : 'Bağlantı gönder'}
          onPress={submitResetRequest}
          disabled={busy}
        />
        <Button label="Geri dön" variant="ghost" onPress={goBackToForm} />
      </Screen>
    );
  }

  if (step === 'sifreGonderildi') {
    return (
      <Screen title="E-postana bak" showBack>
        <Text>Hesap bu e-postaya aitse {email.trim()} adresine bir bağlantı gönderdik.</Text>
        <Text color="textMuted">
          E-postayı bu telefonda aç ve “Reset password” bağlantısına dokun. Uygulama açılacak ve
          yeni şifreni belirleyeceksin. Birkaç dakika içinde gelmezse istenmeyen (spam) klasörüne
          bak.
        </Text>
        <Text variant="title" accessibilityRole="header">
          Bağlantı uygulamayı açmadı mı?
        </Text>
        <Text variant="bodySmall" color="textMuted">
          Maildeki “Reset password” yazısına dokunmadan basılı tut, “Bağlantıyı Kopyala”yı seç ve
          buraya yapıştır.
        </Text>
        <Input
          label="Maildeki bağlantı"
          value={pastedLink}
          onChangeText={setPastedLink}
          placeholder="https://…supabase.co/auth/v1/verify?token=…"
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={500}
          error={linkError}
        />
        <Button
          label="Devam et"
          onPress={() => {
            const link = pastedLink.trim();
            if (!link.includes('/auth/v1/verify') || !link.includes('token=')) {
              setLinkError('Bu, maildeki bağlantıya benzemiyor. Tekrar kopyalayıp yapıştır.');
              return;
            }
            setLinkError(undefined);
            router.push({ pathname: '/sifre-yenile', params: { link } });
          }}
        />
        {__DEV__ ? (
          <Text variant="caption" color="textMuted" selectable>
            Geliştirici notu – yönlendirme adresi: {Linking.createURL('/sifre-yenile')}
          </Text>
        ) : null}
        <Button label="Giriş ekranına dön" variant="ghost" onPress={goBackToForm} />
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
});
