import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';

/**
 * İnternet bağlantısı durumu (Faz 4'te devredilen "çevrimdışı algılama").
 * Bağlantı bilinmiyorsa (null) çevrimiçi sayarız: yanlışlıkla "çevrimdışısın" demek, isteği denemekten kötüdür.
 */
function online(state: NetInfoState): boolean {
  return state.isConnected !== false && state.isInternetReachable !== false;
}

/** Ekranlarda kullanılır; bağlantı değişince yeniden çizilir. */
export function useIsOnline(): boolean {
  const [isOnline, setIsOnline] = useState(true);
  useEffect(() => NetInfo.addEventListener((state) => setIsOnline(online(state))), []);
  return isOnline;
}

/** İstek göndermeden önce: çevrimdışıysak 10 sn zaman aşımını beklemeden hemen haber veririz. */
export async function isOffline(): Promise<boolean> {
  try {
    return !online(await NetInfo.fetch());
  } catch {
    return false;
  }
}
