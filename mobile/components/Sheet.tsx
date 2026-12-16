import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, withAlpha } from '@/theme/theme';

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Ekran okuyucu için: onay penceresi mi (silme gibi) yoksa form mu. */
  alert?: boolean;
};

/** Alttan açılan pencere: fiyat alarmı ve hesap silme onayı gibi kısa işler için. */
export function Sheet({ visible, title, onClose, children, alert }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.fill}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: withAlpha(colors.bg, 0.7) }]}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Pencereyi kapat"
        />
        <View
          accessibilityViewIsModal
          accessibilityRole={alert ? 'alert' : undefined}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: spacing.lg + insets.bottom,
            },
          ]}
        >
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
});
