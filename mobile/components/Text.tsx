import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { typography, type ThemeColors, type TypographyVariant } from '@/theme/theme';

type Props = RNTextProps & {
  variant?: TypographyVariant;
  color?: keyof ThemeColors;
};

/** Tüm metinler bu bileşenle yazılır: tipografi ve renk tasarım sisteminden gelir. */
export function Text({ variant = 'body', color = 'text', style, ...rest }: Props) {
  const { colors } = useTheme();
  return <RNText {...rest} style={[typography[variant], { color: colors[color] }, style]} />;
}
