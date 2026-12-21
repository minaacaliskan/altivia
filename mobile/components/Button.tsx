import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing, withAlpha } from '@/theme/theme';

type Variant = 'primary' | 'ghost' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  disabled?: boolean;
  accessibilityHint?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  accessibilityHint,
}: Props) {
  const { colors } = useTheme();

  const bg =
    variant === 'primary' ? colors.primary : variant === 'danger' ? colors.danger : 'transparent';
  // Kırmızı düğmede yazı zemin rengindedir: koyu temada beyaz yazı okunmuyordu (2,77:1 → 6,84:1).
  const textColor = variant === 'ghost' ? 'text' : variant === 'danger' ? 'bg' : 'onPrimary';
  const borderColor = variant === 'ghost' ? colors.border : 'transparent';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: bg, borderColor },
        pressed && {
          backgroundColor: variant === 'ghost' ? withAlpha(colors.primary, 0.12) : undefined,
          opacity: 0.85,
        },
        disabled && { opacity: 0.45 },
      ]}
    >
      <View style={styles.row}>
        {icon ? <Icon name={icon} color={textColor} /> : null}
        <Text variant="body" color={textColor} style={styles.label}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouch,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { fontWeight: '600', textAlign: 'center' },
});
