import { Linking } from 'react-native';

/**
 * Satıcı bağlantısı yalnızca https ve kullanıcı bilgisi (user:pass@) içermiyorsa açılır.
 * Veritabanı ayrıca bağlantının mağazanın kayıtlı alan adına ait olmasını zorunlu kılar
 * (offers_check_url tetikleyicisi); burası ikinci savunma hattıdır.
 */
export function isSafeStoreUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Satıcı sayfasını açar. Açılamazsa false döner (ekran kullanıcıya haber verir). */
export async function openStoreLink(raw: string | undefined): Promise<boolean> {
  if (!isSafeStoreUrl(raw)) return false;
  try {
    // TODO(onay bekliyor): uygulama içi tarayıcı için expo-web-browser eklenince burası
    // WebBrowser.openBrowserAsync(raw) olacak.
    await Linking.openURL(raw);
    return true;
  } catch {
    return false;
  }
}
