import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Sheet } from './Sheet';
import { Text } from './Text';
import { useToast } from './Toast';
import { useAuth } from '@/lib/auth';
import { formatPrice } from '@/lib/format';
import { getPermissionState, pushProblemText, registerForPush } from '@/lib/notifications';
import { getCatalogSource } from '@/lib/products';
import { spacing } from '@/theme/theme';

// "Şimdi değil" denirse bu oturumda bir daha sorulmaz (ısrar etmeyiz).
let askedThisSession = false;

type SheetProps = { visible: boolean; onAllow: () => void; onLater: () => void; busy: boolean };

/** Sistem izin penceresinden ÖNCE nedenini açıklayan pencere (UX kuralı: izin gerekçeyle istenir). */
export function PushPermissionSheet({ visible, onAllow, onLater, busy }: SheetProps) {
  return (
    <Sheet visible={visible} title="Fiyat düşünce haber verelim mi?" onClose={onLater}>
      <Text variant="bodySmall" color="textMuted">
        Fiyat hedefinin altına inince telefonuna tek bir bildirim göndeririz. Aynı ürün için günde
        en fazla 1 bildirim olur; reklam göndermeyiz. İstediğin zaman telefon ayarlarından
        kapatabilirsin.
      </Text>
      <View style={styles.row}>
        <View style={styles.flex}>
          <Button label="Şimdi değil" variant="ghost" onPress={onLater} />
        </View>
        <View style={styles.flex}>
          <Button
            label={busy ? 'Bekle…' : 'İzin ver'}
            icon="alarm"
            onPress={onAllow}
            disabled={busy}
          />
        </View>
      </View>
    </Sheet>
  );
}

/**
 * Alarm kaydedildikten sonra çağrılır: görünür geri bildirim verir ve gerekirse bildirim iznini açıklayarak ister.
 * Ekran `sheet`'i kendi içinde gösterir.
 */
export function useAlarmNotice() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const userId = user?.id ?? null;

  const afterAlarmSaved = useCallback(
    async (target: number | null) => {
      if (target === null) {
        showToast('Alarm kaldırıldı');
        return;
      }
      const saved = `Alarm kuruldu: ${formatPrice(target)} altı`;
      if (!userId) {
        showToast(`${saved}. Bildirim almak için giriş yap; alarm şimdilik bu cihazda.`);
        return;
      }
      if (getCatalogSource() !== 'supabase') {
        showToast(`${saved}. Demo katalogda bildirim gönderilmez; favorilerinde görürsün.`);
        return;
      }
      const state = await getPermissionState();
      if (state === 'granted') {
        showToast(saved);
        const res = await registerForPush(userId, false); // token'ı tazele (sessiz)
        if (!res.ok) showToast(pushProblemText(res.reason));
      } else if (state === 'undetermined' && !askedThisSession) {
        showToast(saved);
        setOpen(true);
      } else if (state === 'undetermined') {
        showToast(saved);
      } else {
        showToast(`${saved}. ${pushProblemText(state === 'denied' ? 'denied' : 'unsupported')}`);
      }
    },
    [userId, showToast],
  );

  const allow = useCallback(async () => {
    if (!userId) return;
    askedThisSession = true;
    setBusy(true);
    const res = await registerForPush(userId, true);
    setBusy(false);
    setOpen(false);
    showToast(
      res.ok ? 'Bildirimler açık: fiyat düşünce haber vereceğiz' : pushProblemText(res.reason),
    );
  }, [userId, showToast]);

  const later = useCallback(() => {
    askedThisSession = true;
    setOpen(false);
  }, []);

  const sheet = <PushPermissionSheet visible={open} onAllow={allow} onLater={later} busy={busy} />;
  return { afterAlarmSaved, sheet };
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
