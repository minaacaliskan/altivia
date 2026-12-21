import { useRouter } from 'expo-router';
import { useEffect } from 'react';

import { useAuth } from '@/lib/auth';
import { onNotificationTap, registerForPush, setupNotifications } from '@/lib/notifications';
import { getCatalogSource } from '@/lib/products';

/**
 * Görünmez bileşen (Faz 9): bildirim ayarlarını kurar, bildirime dokununca ürünü açar ve
 * izin zaten verilmişse push token'ı sessizce tazeler (token zamanla değişebilir). Asla izin penceresi açmaz.
 */
export function PushRegistrar() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    void setupNotifications();
    return onNotificationTap((productId) =>
      router.push({ pathname: '/urun/[id]', params: { id: productId } }),
    );
  }, [router]);

  useEffect(() => {
    if (userId && getCatalogSource() === 'supabase') void registerForPush(userId, false);
  }, [userId]);

  return null;
}
