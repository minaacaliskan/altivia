import { StyleSheet, View } from 'react-native';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing, withAlpha, type ThemeColors } from '@/theme/theme';

type Props = {
  icon: IconName;
  title: string;
  message: string;
  /** Simgenin rengi; hata durumunda 'danger'. */
  tone?: keyof ThemeColors;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
};

/** Boş, hata ve çevrimdışı durumları için ortak ekran: ne oldu + ne yapabilirsin. */
export function EmptyState({
  icon,
  title,
  message,
  tone = 'accent',
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap} accessibilityRole="summary">
      <View style={[styles.iconWrap, { backgroundColor: withAlpha(colors[tone], 0.16) }]}>
        <Icon name={icon} size={32} color={tone} />
      </View>
      <Text variant="title" style={styles.center}>
        {title}
      </Text>
      <Text variant="body" color="textMuted" style={styles.center}>
        {message}
      </Text>
      <View style={styles.actions}>
        {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
        {secondaryLabel && onSecondary ? (
          <Button label={secondaryLabel} onPress={onSecondary} variant="ghost" />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm },
});
