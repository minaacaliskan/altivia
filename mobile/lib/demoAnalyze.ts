import type { CategoryId } from '@/mocks/products';

/** Kullanıcı mesajı en fazla bu kadar karakter olabilir (güvenlik ilkesi). */
export const MAX_MESSAGE_LENGTH = 500;

export type DemoAnalysis = {
  categoryId?: CategoryId;
  categoryName?: string;
  maxBudget?: number;
  purpose?: string;
  /** Asistan anlamadıysa tahmin etmez, tek bir netleştirme sorusu sorar. */
  clarifyingQuestion?: string;
};

const categoryWords: { id: CategoryId; name: string; words: string[] }[] = [
  { id: 'laptop', name: 'Laptop', words: ['laptop', 'dizüstü', 'bilgisayar'] },
  { id: 'telefon', name: 'Telefon', words: ['telefon', 'akıllı telefon'] },
  { id: 'kulaklik', name: 'Kulaklık', words: ['kulaklık'] },
  { id: 'televizyon', name: 'Televizyon', words: ['televizyon', 'tv'] },
  {
    id: 'ev-aleti',
    name: 'Küçük ev aleti',
    words: ['süpürge', 'kahve', 'blender', 'ütü', 'air fryer', 'airfryer'],
  },
  {
    id: 'makyaj',
    name: 'Makyaj',
    words: ['makyaj', 'ruj', 'fondöten', 'maskara', 'far paleti', 'bb krem', 'allık', 'kapatıcı'],
  },
  {
    id: 'cilt-bakimi',
    name: 'Cilt bakımı',
    words: ['cilt bakım', 'nemlendirici', 'güneş krem', 'serum', 'tonik', 'krem'],
  },
  {
    id: 'giyim',
    name: 'Giyim',
    words: ['kıyafet', 'tişört', 'gömlek', 'pantolon', 'sweatshirt', 'kaban', 'mont', 'elbise'],
  },
  {
    id: 'ayakkabi',
    name: 'Ayakkabı',
    words: ['ayakkabı', 'sneaker', 'bot', 'çizme', 'terlik'],
  },
];

const purposeWords: { purpose: string; words: string[] }[] = [
  { purpose: 'Ders / yazılım', words: ['ders', 'yazılım', 'okul', 'öğrenci'] },
  { purpose: 'Spor / koşu', words: ['koşu', 'spor'] },
  { purpose: 'Oyun', words: ['oyun'] },
  { purpose: 'Basit kullanım', words: ['basit', 'annem', 'babam'] },
];

/**
 * SADECE DEMO: gerçek yapay zekâ Faz 6'da eklenecek (sunucuda, şema doğrulamalı).
 * Burada yalnızca anahtar kelimelere bakılır; amaç ekran akışını göstermektir.
 */
export function demoAnalyze(rawMessage: string): DemoAnalysis {
  const message = rawMessage.slice(0, MAX_MESSAGE_LENGTH).toLocaleLowerCase('tr-TR');

  const category = categoryWords.find((c) => c.words.some((w) => message.includes(w)));
  const purpose = purposeWords.find((p) => p.words.some((w) => message.includes(w)))?.purpose;

  // "25.000 TL", "25000", "3.000 TL altı" gibi tutarları yakalar.
  const budgetMatch = message.match(/(\d{1,3}(?:\.\d{3})+|\d{3,6})/);
  const maxBudget = budgetMatch ? Number(budgetMatch[1].replace(/\./g, '')) : undefined;

  if (!category) {
    return {
      maxBudget,
      purpose,
      clarifyingQuestion:
        'Hangi tür ürün arıyorsun? Örneğin telefon, laptop, makyaj, cilt bakımı, giyim ya da ayakkabı yazabilirsin.',
    };
  }
  return { categoryId: category.id, categoryName: category.name, maxBudget, purpose };
}
