import * as WebBrowser from 'expo-web-browser';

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

/**
 * Satıcı sayfasını uygulama içi tarayıcıda açar (kullanıcı uygulamadan çıkmaz, "Bitti" ile döner).
 * Açılamazsa false döner (ekran kullanıcıya haber verir).
 */
export async function openStoreLink(raw: string | undefined): Promise<boolean> {
  if (!isSafeStoreUrl(raw)) return false;
  try {
    await WebBrowser.openBrowserAsync(raw, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    });
    return true;
  } catch {
    return false;
  }
}
