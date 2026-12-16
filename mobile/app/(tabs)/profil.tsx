import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { useTheme, type ThemeMode } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/theme';

const modes: { mode: ThemeMode; label: string }[] = [
  { mode: 'light', label: 'Açık' },
  { mode: 'dark', label: 'Koyu' },
  { mode: 'system', label: 'Otomatik' },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { mode, setMode } = useTheme();
  const { showToast } = useToast();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <Screen title="Profil" hasTabBar>
      <Card>
        <Text variant="bodySmall" color="textMuted">
          Hesap
        </Text>
        <Text style={{ fontWeight: '700' }}>Misafir olarak geziyorsun</Text>
        <Text variant="bodySmall" color="textMuted">
          Favorilerini ve fiyat alarmlarını saklamak için giriş yap.
        </Text>
        <Button label="Giriş yap / Kayıt ol" onPress={() => router.push('/giris')} />
      </Card>

      <Card onPress={() => router.push('/rapor')} accessibilityLabel="Tasarruf raporunu aç">
        <Text variant="title">Tasarruf raporu</Text>
        <Text variant="bodySmall" color="textMuted">
          Fiyat takibiyle ne kadar tasarruf ettiğini gör.
        </Text>
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Görünüm
        </Text>
        <View style={styles.wrap}>
          {modes.map((m) => (
            <Chip
              key={m.mode}
              label={m.label}
              selected={mode === m.mode}
              onPress={() => setMode(m.mode)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <Text variant="title" accessibilityRole="header">
          Hesabı sil
        </Text>
        <Text variant="bodySmall" color="textMuted">
          Hesabın, favorilerin ve alarmların kalıcı olarak silinir. Bu işlem geri alınamaz. (KVKK)
        </Text>
        <Button label="Hesabımı sil" variant="danger" onPress={() => setDeleteOpen(true)} />
      </Card>

      <Text variant="caption" color="textMuted">
        ALTIVIA · Daha Akıllı Alışveriş, Daha Uygun Fiyat.
      </Text>

      <Sheet
        visible={deleteOpen}
        title="Hesabın silinsin mi?"
        onClose={() => setDeleteOpen(false)}
        alert
      >
        <Text variant="bodySmall" color="textMuted">
          Tüm verilerin kalıcı olarak silinir. Bu işlem geri alınamaz.
        </Text>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button label="Vazgeç" variant="ghost" onPress={() => setDeleteOpen(false)} />
          </View>
          <View style={styles.flex}>
            <Button
              label="Evet, sil"
              variant="danger"
              onPress={() => {
                setDeleteOpen(false);
                // Gerçek silme Faz 4'te (Supabase) bağlanacak.
                showToast('Demo: hesap silme Faz 4’te çalışacak');
              }}
            />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
