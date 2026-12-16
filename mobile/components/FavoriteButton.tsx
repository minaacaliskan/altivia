import { Pressable, StyleSheet } from 'react-native';

import { Icon } from './Icon';
import { useToast } from './Toast';
import { useAppState } from '@/lib/AppState';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch } from '@/theme/theme';

type Props = { productId: string; productName: string };

/** Kalp düğmesi: favoriye ekler/çıkarır ve görünür geri bildirim verir. */
export function FavoriteButton({ productId, productName }: Props) {
  const { colors } = useTheme();
  const { isFavorite, toggleFavorite } = useAppState();
  const { showToast } = useToast();
  const active = isFavorite(productId);

  return (
    <Pressable
      onPress={() => {
        const added = toggleFavorite(productId);
        showToast(
          added ? `${productName} favorilere eklendi` : `${productName} favorilerden çıkarıldı`,
        );
      }}
      accessibilityRole="button"
      accessibilityLabel={
        active ? `${productName} favorilerden çıkar` : `${productName} favorilere ekle`
      }
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && { backgroundColor: colors.surface2 },
      ]}
    >
      <Icon name={active ? 'heartFilled' : 'heart'} size={24} color={active ? 'danger' : 'text'} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
