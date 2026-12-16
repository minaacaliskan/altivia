import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { Icon } from './Icon';
import { Text } from './Text';
import { useTheme } from '@/theme/ThemeProvider';
import { minTouch, spacing } from '@/theme/theme';

type Props = {
  title: string;
  children: ReactNode;
  /** true: sol üstte geri düğmesi çıkar (alt sekme ekranlarında false). */
  showBack?: boolean;
  /** false: içerik kendi kaydırmasını yönetir (FlatList gibi). */
  scroll?: boolean;
  /** Başlığın sağındaki eylem (örn. favori kalbi). */
  headerRight?: ReactNode;
  /** Alt sekme menüsü olan ekranlarda alt güvenli alan sekmeye aittir. */
  hasTabBar?: boolean;
};

/** Tüm ekranların ortak iskeleti: güvenli alan + başlık + (isteğe bağlı) geri düğmesi. */
export function Screen({
  title,
  children,
  showBack,
  scroll = true,
  headerRight,
  hasTabBar,
}: Props) {
  const { colors } = useTheme();
  const router = useRouter();

  const header = (
    <View style={styles.header}>
      {showBack ? (
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          accessibilityRole="button"
          accessibilityLabel="Geri"
          style={({ pressed }) => [
            styles.back,
            { backgroundColor: colors.surface, borderColor: colors.border },
            pressed && { backgroundColor: colors.surface2 },
          ]}
        >
          <Icon name="back" size={28} />
        </Pressable>
      ) : null}
      <Text variant="headline" style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
      {headerRight}
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.bg }]}
      edges={hasTabBar ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}
    >
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={styles.flex}>
          <View style={styles.headerPad}>{header}</View>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg },
  headerPad: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
  back: {
    width: minTouch,
    height: minTouch,
    borderRadius: minTouch / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
