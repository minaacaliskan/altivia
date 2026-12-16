import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useState } from 'react';

import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, radius, spacing } from '@/theme/theme';

type Props = TextInputProps & {
  label: string;
  hint?: string;
  error?: string;
};

/**
 * Etiketli giriş alanı. Sınır rengi `textMuted` ile çizilir (zeminle ≥ 3:1 kontrast),
 * odakta `accent` rengine döner; hata varsa `danger` + metin (renk tek başına bilgi taşımaz).
 */
export function Input({ label, hint, error, style, onFocus, onBlur, ...rest }: Props) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  const borderColor = error ? colors.danger : focused ? colors.accent : colors.textMuted;

  return (
    <View style={styles.wrap}>
      <Text variant="bodySmall" color="textMuted">
        {label}
      </Text>
      <TextInput
        {...rest}
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface2,
            color: colors.text,
            borderColor,
            borderWidth: focused || error ? 2 : 1,
          },
          style,
        ]}
      />
      {error ? (
        <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" color="textMuted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  input: {
    minHeight: minTouch,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 16,
  },
});
