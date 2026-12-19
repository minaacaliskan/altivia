import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Input } from '@/components/Input';
import { Screen } from '@/components/Screen';
import { Sheet } from '@/components/Sheet';
import { Text } from '@/components/Text';
import { useToast } from '@/components/Toast';
import { useAuth } from '@/lib/auth';
import { getCategories } from '@/lib/products';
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
  const [deleting, setDeleting] = useState(false);
  const { user, profile, configured, signOut, deleteAccount, updateProfile } = useAuth();
  // null: kullanıcı henüz yazmadı → profildeki kayıtlı bütçe gösterilir.
  const [budgetEdit, setBudgetEdit] = useState<string | null>(null);
  const [budgetError, setBudgetError] = useState<string | undefined>();
  const budgetText = budgetEdit ?? (profile?.default_budget ? String(profile.default_budget) : '');

  const save = async (patch: Parameters<typeof updateProfile>[0], okMessage?: string) => {
    const res = await updateProfile(patch);
    if (!res.ok) showToast(res.error);
    else if (okMessage) showToast(okMessage);
  };

  const saveBudget = () => {
    const digits = budgetText.replace(/\D/g, '');
    if (digits === '') {
      setBudgetError(undefined);
      setBudgetEdit(null);
      void save({ default_budget: null }, 'Bütçe temizlendi');
      return;
    }
    const value = Number(digits);
    if (value <= 0 || value > 10_000_000) {
      setBudgetError('1 ile 10.000.000 TL arasında bir tutar yaz.');
      return;
    }
    setBudgetError(undefined);
    setBudgetEdit(null);
    void save({ default_budget: value }, 'Bütçe kaydedildi');
  };

  const toggleInterest = (id: string) => {
    if (!profile) return;
    const next = profile.interest_categories.includes(id)
      ? profile.interest_categories.filter((x) => x !== id)
      : [...profile.interest_categories, id];
    void save({ interest_categories: next });
  };

  const pickTheme = (m: ThemeMode) => {
    setMode(m);
    if (user) void save({ theme: m });
  };

  const confirmDelete = async () => {
    setDeleting(true);
    const res = await deleteAccount();
    setDeleting(false);
    setDeleteOpen(false);
    showToast(res.ok ? 'Hesabın ve tüm verilerin silindi' : res.error);
  };

  return (
    <Screen title="Profil" hasTabBar>
      {user ? (
        <Card>
          <Text variant="bodySmall" color="textMuted">
            Hesap
          </Text>
          <Text style={{ fontWeight: '700' }}>{user.email}</Text>
          <Button
            label="Çıkış yap"
            variant="ghost"
            onPress={async () => {
              await signOut();
              showToast('Çıkış yapıldı');
            }}
          />
        </Card>
      ) : (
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
      )}

      {user && profile ? (
        <Card>
          <Text variant="title" accessibilityRole="header">
            Alışveriş tercihlerin
          </Text>
          <Input
            label="Varsayılan bütçe (TL)"
            hint="Asistan bütçeni sormadan önce bunu önerir. Boş bırakabilirsin."
            value={budgetText}
            onChangeText={setBudgetEdit}
            onEndEditing={saveBudget}
            keyboardType="number-pad"
            maxLength={8}
            placeholder="Örn. 25000"
            error={budgetError}
          />
          <Text variant="bodySmall" color="textMuted">
            İlgilendiğin kategoriler
          </Text>
          <View style={styles.wrap}>
            {getCategories().map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={profile.interest_categories.includes(c.id)}
                onPress={() => toggleInterest(c.id)}
              />
            ))}
          </View>
        </Card>
      ) : null}

      <Card onPress={() => router.push('/rapor')} accessibilityLabel="Tasarruf raporunu aç">
        <Text variant="title">Tasarruf raporu</Text>
        <Text variant="bodySmall" color="textMuted">
          Fiyat takibiyle ne kadar tasarruf ettiğini gör.
        </Text>
      </Card>

      <Card
        onPress={() => router.push('/kaynaklar')}
        accessibilityLabel="Veri kaynaklarını aç"
        accessibilityHint="Fiyatların nereden geldiğini ve son güncelleme zamanını gösterir"
      >
        <Text variant="title">Veri kaynakları</Text>
        <Text variant="bodySmall" color="textMuted">
          Fiyatlar nereden geliyor, en son ne zaman güncellendi?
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
              onPress={() => pickTheme(m.mode)}
            />
          ))}
        </View>
      </Card>

      {user && configured ? (
        <Card>
          <Text variant="title" accessibilityRole="header">
            Hesabı sil
          </Text>
          <Text variant="bodySmall" color="textMuted">
            Hesabın, favorilerin ve alarmların kalıcı olarak silinir. Bu işlem geri alınamaz. (KVKK)
          </Text>
          <Button label="Hesabımı sil" variant="danger" onPress={() => setDeleteOpen(true)} />
        </Card>
      ) : null}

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
              label={deleting ? 'Siliniyor…' : 'Evet, sil'}
              variant="danger"
              disabled={deleting}
              onPress={confirmDelete}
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
