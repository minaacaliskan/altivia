import type { Parsed } from '@/lib/analyze';
import { filterProducts, lowestOffer } from '@/lib/products';
import type { CategoryId } from '@/mocks/products';

/** Kartın altındaki dokunmalık hızlı cevap: `label` ekranda görünür, `send` sunucuya gider. */
export type QuickReply = { label: string; send: string };

const MAX_QUICK_REPLIES = 3;

// Her kategori için akla gelen bir sonraki adım. `key`, ölçütlerde zaten varsa öneri gösterilmez.
const EXTRAS: Record<CategoryId, { key: string; label: string; send: string }[]> = {
  laptop: [
    { key: 'oyun', label: 'Oyun için de olsun 🎮', send: 'oyun için de olsun' },
    { key: 'hafif', label: 'Hafif olsun 🪶', send: 'hafif olsun' },
  ],
  telefon: [
    { key: 'fotoğraf', label: 'Kamera önemli 📸', send: 'kamera önemli' },
    { key: 'oyun', label: 'Oyun için de olsun 🎮', send: 'oyun için de olsun' },
  ],
  kulaklik: [
    { key: 'kablosuz', label: 'Kablosuz olsun 🎧', send: 'kablosuz olsun' },
    { key: 'gürültü engelleme', label: 'Gürültü engellesin 🤫', send: 'gürültü engellemeli olsun' },
  ],
  televizyon: [
    { key: 'film', label: 'Film için 🎬', send: 'film için' },
    { key: 'oyun', label: 'Oyun için de olsun 🎮', send: 'oyun için de olsun' },
  ],
  'ev-aleti': [],
  makyaj: [
    { key: 'uzun süre kalıcı', label: 'Uzun süre kalıcı olsun ⏳', send: 'uzun süre kalıcı olsun' },
    { key: 'vegan', label: 'Vegan olsun 🌱', send: 'vegan olsun' },
  ],
  'cilt-bakimi': [
    { key: 'parfümsüz', label: 'Parfümsüz olsun 🌿', send: 'parfümsüz olsun' },
    { key: 'SPF', label: 'SPF’li olsun ☀️', send: 'spf li olsun' },
  ],
  giyim: [
    { key: 'pamuklu', label: 'Pamuklu olsun 🌾', send: 'pamuklu olsun' },
    { key: 'kış', label: 'Kış için 🧣', send: 'kış için' },
  ],
  ayakkabi: [
    { key: 'su geçirmez', label: 'Su geçirmez olsun 💧', send: 'su geçirmez olsun' },
    { key: 'hafif', label: 'Hafif olsun 🪶', send: 'hafif olsun' },
  ],
};

export function quickRepliesFor(p: Parsed): QuickReply[] {
  if (!p.category) return [];
  const out: QuickReply[] = [];
  if (p.budget_max != null) {
    out.push({ label: 'Daha ucuz olsun 💸', send: 'daha ucuz olsun' });
    out.push({ label: 'Bütçeyi artır 💰', send: 'bütçeyi artır' });
  }
  const taken = new Set([...p.purposes, ...p.must_have, ...p.exclude]);
  for (const extra of EXTRAS[p.category]) {
    if (!taken.has(extra.key)) out.push({ label: extra.label, send: extra.send });
  }
  return out.slice(0, MAX_QUICK_REPLIES);
}

/** Bütçe uyarısı: bu bütçede ürün yoksa katalogdaki en düşük fiyat (fiyat yalnızca katalogdan gelir). */
export type BudgetHint = { cheapest: number; suggestedBudget: number; isDemo: boolean };

const ROUND_TO = 500;

export function budgetHintFor(p: Parsed): BudgetHint | null {
  if (!p.category || p.budget_max == null) return null;
  if (filterProducts({ categoryId: p.category, maxBudget: p.budget_max }).length > 0) return null;
  const inCategory = filterProducts({ categoryId: p.category });
  if (inCategory.length === 0) return null;
  let cheapest = inCategory[0];
  for (const product of inCategory) {
    if (lowestOffer(product).price < lowestOffer(cheapest).price) cheapest = product;
  }
  const price = lowestOffer(cheapest).price;
  return {
    cheapest: price,
    // Yukarı yuvarlanır ki önerilen bütçeyle o ürün gerçekten sonuçlarda çıksın.
    suggestedBudget: Math.ceil(price / ROUND_TO) * ROUND_TO,
    isDemo: cheapest.isDemo,
  };
}

/** Uygulama açılınca gösterilen selam, telefonun saatine göre değişir. */
export function greetingFor(date: Date): string {
  const hour = date.getHours();
  const hello =
    hour >= 5 && hour < 12
      ? 'Günaydın! ☀️'
      : hour >= 12 && hour < 18
        ? 'Merhaba! 👋'
        : hour >= 18 && hour < 23
          ? 'İyi akşamlar! 🌆'
          : 'İyi geceler! 🌙';
  return `${hello} Ne almak istediğini kendi cümlenle yaz. Bütçeni ve ne için kullanacağını da söylersen daha iyi öneririm.`;
}
