import { Pressable, StyleSheet } from 'react-native';

import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing, withAlpha } from '@/theme/theme';

type Props = {
  label: string;
  onPress: () => void;
  selected?: boolean;
  accessibilityHint?: string;
};

/** Seçilebilir küçük düğme: kategori, örnek cümle, tema seçimi için. */
export function Chip({ label, onPress, selected, accessibilityHint }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? withAlpha(colors.primary, 0.2) : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
        pressed && { backgroundColor: colors.surface2 },
      ]}
    >
      <Text variant="bodySmall" style={selected ? { fontWeight: '700' } : undefined}>
        {selected ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: minTouch,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
