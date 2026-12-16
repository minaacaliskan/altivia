import { StyleSheet, View } from 'react-native';

import { Icon } from './Icon';
import { Text } from './Text';
import { spacing } from '@/theme/theme';

/** Yeni şifre kuralları: kayıt ve şifre yenileme ekranlarında aynı kurallar kullanılır. */
export const passwordRules = [
  { label: 'En az 10 karakter', test: (p: string) => p.length >= 10 },
  { label: 'En az 1 büyük harf', test: (p: string) => /[A-ZÇĞİÖŞÜ]/.test(p) },
  { label: 'En az 1 rakam', test: (p: string) => /\d/.test(p) },
];

export function isStrongPassword(password: string): boolean {
  return passwordRules.every((r) => r.test(password));
}

/** Kuralları canlı gösterir; renk tek başına bilgi taşımaz (simge + ekran okuyucu metni). */
export function PasswordRules({ password }: { password: string }) {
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
  rules: { gap: spacing.xs },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
