// DEMO VERİ – ürünlerin, markaların, satıcıların ve fiyatların hepsi UYDURMADIR.
// Gerçek fiyat izlenimi vermemek için her kayıtta isDemo: true vardır ve arayüzde "Demo veri" rozeti görünür.
// Faz 8'de bu dosyanın yerini Supabase'teki izinli kaynaklardan gelen veri alır.

export type CategoryId = 'telefon' | 'laptop' | 'kulaklik' | 'televizyon' | 'ev-aleti';

export type Category = { id: CategoryId; name: string; specKeys: string[] };

export type Offer = {
  store: string;
  /** TL cinsinden fiyat */
  price: number;
  /** Fiyatın kaç saat önce kontrol edildiği (güncellik göstergesi için) */
  checkedHoursAgo: number;
  /** Satıcının ürün sayfası (https). Demo katalogda yoktur. */
  url?: string;
  /** Para birimi (ISO 4217); yoksa TRY varsayılır. */
  currency?: string;
  /** Verinin kaynağı (örn. izinli veri akışı adı) */
  source?: string;
};

export type Product = {
  id: string;
  name: string;
  /** Marka ve varyant (renk/hafıza); demo katalogda yoktur. */
  brand?: string;
  variant?: string;
  categoryId: CategoryId;
  /** Kısa, tek cümlelik açıklama (liste kartında) */
  summary: string;
  /** Özellik adı → değer. Olmayan özellik arayüzde "Bilgi yok" olarak gösterilir. */
  specs: Record<string, string>;
  /** Fiyat/performans puanı (0–10) */
  score: number;
  offers: Offer[];
  isDemo: boolean;
};

export const categories: Category[] = [
  { id: 'telefon', name: 'Telefon', specKeys: ['İşlemci', 'RAM', 'Depolama', 'Ekran', 'Pil'] },
  {
    id: 'laptop',
    name: 'Laptop',
    specKeys: ['İşlemci', 'RAM', 'Depolama', 'Ekran', 'Ağırlık', 'Pil'],
  },
  {
    id: 'kulaklik',
    name: 'Kulaklık',
    specKeys: ['Tür', 'Bağlantı', 'Pil ömrü', 'Gürültü engelleme'],
  },
  {
    id: 'televizyon',
    name: 'Televizyon',
    specKeys: ['Ekran boyutu', 'Çözünürlük', 'Panel', 'Yenileme hızı'],
  },
  { id: 'ev-aleti', name: 'Küçük ev aleti', specKeys: ['Tür', 'Güç', 'Kapasite'] },
];

const A = 'Örnek Satıcı A';
const B = 'Örnek Satıcı B';
const C = 'Örnek Satıcı C';
const o = (store: string, price: number, checkedHoursAgo: number): Offer => ({
  store,
  price,
  checkedHoursAgo,
});

export const products: Product[] = [
  // ---- Laptop (7) ----
  {
    id: 'lumen-air-14',
    name: 'Lumen Air 14',
    categoryId: 'laptop',
    score: 8.7,
    summary: 'Hafif, günlük ders ve yazılım işleri için dengeli.',
    specs: {
      İşlemci: 'Ryzen 5',
      RAM: '16 GB',
      Depolama: '512 GB SSD',
      Ekran: '14"',
      Ağırlık: '1,3 kg',
      'Ekran kartı': 'Dahili (Radeon)',
    },
    offers: [o(A, 23499, 3), o(B, 23990, 24), o(C, 22900, 216)],
    isDemo: true,
  },
  {
    id: 'kora-slim-15',
    name: 'Kora Slim 15',
    categoryId: 'laptop',
    score: 8.2,
    summary: 'Listedeki en ucuz 16 GB RAM’li seçeneklerden biri.',
    specs: {
      İşlemci: 'Core i5',
      RAM: '16 GB',
      Depolama: '512 GB SSD',
      Ekran: '15,6"',
      Ağırlık: '1,7 kg',
      Pil: '9 saat',
      'Ekran kartı': 'Dahili (Iris Xe)',
    },
    offers: [o(B, 21999, 24), o(A, 22450, 5), o(C, 22790, 48)],
    isDemo: true,
  },
  {
    id: 'vexa-pro-15',
    name: 'Vexa Pro 15',
    categoryId: 'laptop',
    score: 7.9,
    summary: '1 TB depolama ve güçlü işlemci; bütçenin sınırında.',
    specs: {
      İşlemci: 'Ryzen 7',
      RAM: '16 GB',
      Depolama: '1 TB SSD',
      Ekran: '15,6"',
      Ağırlık: '1,8 kg',
      Pil: '8 saat',
      'Ekran kartı': 'Dahili (Radeon)',
    },
    offers: [o(C, 24750, 216), o(A, 24900, 2)],
    isDemo: true,
  },
  {
    id: 'nova-book-13',
    name: 'Nova Book 13',
    categoryId: 'laptop',
    score: 7.1,
    summary: 'Küçük ve taşınabilir; temel ofis işleri için yeter.',
    specs: {
      İşlemci: 'Core i3',
      RAM: '8 GB',
      Depolama: '256 GB SSD',
      Ekran: '13,3"',
      Ağırlık: '1,2 kg',
      Pil: '10 saat',
      'Ekran kartı': 'Dahili (UHD)',
    },
    offers: [o(A, 15999, 6), o(B, 16490, 30)],
    isDemo: true,
  },
  {
    id: 'orion-oyuncu-16',
    name: 'Orion Oyuncu 16',
    categoryId: 'laptop',
    score: 7.6,
    summary: 'Ayrık ekran kartıyla oyun ve render için.',
    specs: {
      İşlemci: 'Ryzen 7',
      RAM: '16 GB',
      Depolama: '1 TB SSD',
      Ekran: '16" 165 Hz',
      Ağırlık: '2,3 kg',
      'Ekran kartı': 'RTX 4060',
    },
    offers: [o(B, 38900, 4), o(C, 39500, 72)],
    isDemo: true,
  },
  {
    id: 'zefir-ogrenci-14',
    name: 'Zefir Öğrenci 14',
    categoryId: 'laptop',
    score: 6.8,
    summary: 'En uygun fiyatlı giriş seviyesi; hafif işler için.',
    specs: {
      İşlemci: 'Intel N100',
      RAM: '8 GB',
      Depolama: '256 GB SSD',
      Ekran: '14"',
      Ağırlık: '1,4 kg',
      'Ekran kartı': 'Dahili (UHD)',
    },
    offers: [o(A, 11499, 12), o(C, 11990, 100)],
    isDemo: true,
  },
  {
    id: 'arda-yaratici-16',
    name: 'Arda Yaratıcı 16',
    categoryId: 'laptop',
    score: 8.0,
    summary: 'OLED ekran ve 32 GB RAM; tasarım ve video için.',
    specs: {
      İşlemci: 'Core Ultra 7',
      RAM: '32 GB',
      Depolama: '1 TB SSD',
      Ekran: '16" OLED',
      Ağırlık: '1,9 kg',
      Pil: '11 saat',
      'Ekran kartı': 'RTX 4050',
    },
    offers: [o(A, 52900, 8), o(B, 54990, 20)],
    isDemo: true,
  },

  // ---- Telefon (7) ----
  {
    id: 'lima-x5',
    name: 'Lima X5',
    categoryId: 'telefon',
    score: 8.5,
    summary: 'Fiyatına göre güçlü işlemci ve iki günü bulan pil.',
    specs: {
      İşlemci: 'Dimensity 7300',
      RAM: '8 GB',
      Depolama: '256 GB',
      Ekran: '6,7" AMOLED',
      Pil: '5000 mAh',
      Kamera: '50 MP',
    },
    offers: [o(A, 12999, 5), o(B, 13490, 26), o(C, 12750, 120)],
    isDemo: true,
  },
  {
    id: 'lima-x5-lite',
    name: 'Lima X5 Lite',
    categoryId: 'telefon',
    score: 8.0,
    summary: 'X5’in sadeleştirilmiş, daha ucuz sürümü.',
    specs: {
      İşlemci: 'Dimensity 6100',
      RAM: '6 GB',
      Depolama: '128 GB',
      Ekran: '6,6" LCD',
      Pil: '5000 mAh',
      Kamera: '13 MP',
    },
    offers: [o(B, 8999, 10), o(A, 9250, 3)],
    isDemo: true,
  },
  {
    id: 'sade-s2',
    name: 'Sade S2',
    categoryId: 'telefon',
    score: 7.2,
    summary: 'Büyük yazı ve sade arayüz; kolay kullanım isteyenlere.',
    specs: {
      İşlemci: 'Helio G36',
      RAM: '4 GB',
      Depolama: '64 GB',
      Ekran: '6,5" LCD',
      Pil: '5000 mAh',
      Kamera: '8 MP',
    },
    offers: [o(C, 4799, 36), o(A, 4990, 7)],
    isDemo: true,
  },
  {
    id: 'tuna-pro-12',
    name: 'Tuna Pro 12',
    categoryId: 'telefon',
    score: 8.1,
    summary: 'Kamera odaklı üst-orta seviye model.',
    specs: {
      İşlemci: 'Snapdragon 7 Gen 3',
      RAM: '12 GB',
      Depolama: '256 GB',
      Ekran: '6,6" AMOLED',
      Pil: '4800 mAh',
      Kamera: '50 MP OIS + 12 MP ultra geniş',
    },
    offers: [o(A, 21499, 9), o(B, 21990, 48)],
    isDemo: true,
  },
  {
    id: 'bora-max',
    name: 'Bora Max',
    categoryId: 'telefon',
    score: 7.8,
    summary: 'Büyük ekran ve hızlı şarj; oyun ve video için.',
    specs: {
      İşlemci: 'Snapdragon 6 Gen 1',
      RAM: '8 GB',
      Depolama: '256 GB',
      Ekran: '6,9" AMOLED',
      Kamera: '64 MP + 8 MP ultra geniş',
    },
    offers: [o(B, 14990, 15), o(C, 15490, 200)],
    isDemo: true,
  },
  {
    id: 'mira-ultra',
    name: 'Mira Ultra',
    categoryId: 'telefon',
    score: 7.4,
    summary: 'Amiral gemisi özellikleri; fiyatı da ona göre.',
    specs: {
      İşlemci: 'Snapdragon 8 Gen 3',
      RAM: '12 GB',
      Depolama: '512 GB',
      Ekran: '6,8" LTPO',
      Pil: '5000 mAh',
      Kamera: '200 MP OIS + 50 MP tele',
    },
    offers: [o(A, 42990, 6), o(B, 43900, 40)],
    isDemo: true,
  },
  {
    id: 'ege-5',
    name: 'Ege 5',
    categoryId: 'telefon',
    score: 7.6,
    summary: 'Yedek telefon olarak makul, temel ihtiyaçlar için.',
    specs: {
      İşlemci: 'Unisoc T612',
      RAM: '4 GB',
      Depolama: '128 GB',
      Ekran: '6,6" LCD',
      Pil: '5000 mAh',
      Kamera: '13 MP',
    },
    offers: [o(C, 5999, 18), o(A, 6190, 4)],
    isDemo: true,
  },

  // ---- Kulaklık (7) ----
  {
    id: 'kosu-buds',
    name: 'Koşu Buds',
    categoryId: 'kulaklik',
    score: 8.6,
    summary: 'Terlemeye dayanıklı, kulakta sabit duran spor kulaklık.',
    specs: {
      Tür: 'Kulak içi',
      Bağlantı: 'Bluetooth 5.3',
      'Pil ömrü': '8 saat',
      'Gürültü engelleme': 'Yok',
    },
    offers: [o(A, 1799, 2), o(B, 1890, 22), o(C, 1750, 150)],
    isDemo: true,
  },
  {
    id: 'tempo-air',
    name: 'Tempo Air',
    categoryId: 'kulaklik',
    score: 8.3,
    summary: 'Hafif tasarım ve şarj kutusuyla 28 saat kullanım.',
    specs: {
      Tür: 'Kulak içi',
      Bağlantı: 'Bluetooth 5.4',
      'Pil ömrü': '7 saat (kutuyla 28)',
      'Gürültü engelleme': 'Aktif',
    },
    offers: [o(B, 2650, 11), o(A, 2799, 3)],
    isDemo: true,
  },
  {
    id: 'sessiz-pro',
    name: 'Sessiz Pro',
    categoryId: 'kulaklik',
    score: 8.0,
    summary: 'Güçlü gürültü engelleme; uçakta ve toplu taşımada rahat.',
    specs: {
      Tür: 'Kulak üstü',
      Bağlantı: 'Bluetooth 5.3',
      'Pil ömrü': '35 saat',
      'Gürültü engelleme': 'Aktif',
    },
    offers: [o(A, 5490, 14), o(C, 5690, 90)],
    isDemo: true,
  },
  {
    id: 'basic-bt',
    name: 'Basic BT',
    categoryId: 'kulaklik',
    score: 7.0,
    summary: 'En ucuz kablosuz seçenek; günlük kullanım için.',
    specs: { Tür: 'Kulak içi', Bağlantı: 'Bluetooth 5.1', 'Pil ömrü': '5 saat' },
    offers: [o(C, 599, 30), o(A, 649, 8)],
    isDemo: true,
  },
  {
    id: 'studyo-s1',
    name: 'Stüdyo S1',
    categoryId: 'kulaklik',
    score: 7.7,
    summary: 'Kablolu, dengeli ses; müzik dinleme ve düzenleme için.',
    specs: { Tür: 'Kulak üstü', Bağlantı: 'Kablolu (3,5 mm)', 'Gürültü engelleme': 'Pasif' },
    offers: [o(B, 2190, 60), o(A, 2290, 5)],
    isDemo: true,
  },
  {
    id: 'oyun-x',
    name: 'Oyun X',
    categoryId: 'kulaklik',
    score: 7.5,
    summary: 'Mikrofonlu oyuncu kulaklığı, geniş yastıklı.',
    specs: { Tür: 'Kulak üstü', Bağlantı: 'USB / 3,5 mm', 'Gürültü engelleme': 'Pasif' },
    offers: [o(C, 1450, 44), o(B, 1520, 12)],
    isDemo: true,
  },
  {
    id: 'bant-fit',
    name: 'Bant Fit',
    categoryId: 'kulaklik',
    score: 7.9,
    summary: 'Boyun bantlı; düşme derdi olmadan spor için.',
    specs: {
      Tür: 'Boyun bantlı',
      Bağlantı: 'Bluetooth 5.2',
      'Pil ömrü': '14 saat',
      'Gürültü engelleme': 'Yok',
    },
    offers: [o(A, 999, 9), o(C, 1049, 70)],
    isDemo: true,
  },

  // ---- Televizyon (5) ----
  {
    id: 'vista-43',
    name: 'Vista 43',
    categoryId: 'televizyon',
    score: 8.2,
    summary: 'Küçük odalar için 4K ve akıllı sistem.',
    specs: { 'Ekran boyutu': '43"', Çözünürlük: '4K', Panel: 'LED', 'Yenileme hızı': '60 Hz' },
    offers: [o(A, 14490, 7), o(B, 14990, 33)],
    isDemo: true,
  },
  {
    id: 'vista-55',
    name: 'Vista 55',
    categoryId: 'televizyon',
    score: 8.4,
    summary: 'Salon için en dengeli boy ve fiyat.',
    specs: { 'Ekran boyutu': '55"', Çözünürlük: '4K', Panel: 'LED', 'Yenileme hızı': '60 Hz' },
    offers: [o(B, 19990, 13), o(A, 20490, 4), o(C, 19750, 180)],
    isDemo: true,
  },
  {
    id: 'parlak-qled-65',
    name: 'Parlak QLED 65',
    categoryId: 'televizyon',
    score: 7.9,
    summary: 'Canlı renkler ve yüksek parlaklık; büyük salonlar için.',
    specs: { 'Ekran boyutu': '65"', Çözünürlük: '4K', Panel: 'QLED', 'Yenileme hızı': '120 Hz' },
    offers: [o(A, 37990, 10), o(C, 38490, 52)],
    isDemo: true,
  },
  {
    id: 'mini-32',
    name: 'Mini 32',
    categoryId: 'televizyon',
    score: 7.3,
    summary: 'Mutfak ya da çocuk odası için küçük ve ucuz.',
    specs: { 'Ekran boyutu': '32"', Çözünürlük: 'HD', Panel: 'LED' },
    offers: [o(C, 5499, 25), o(B, 5690, 6)],
    isDemo: true,
  },
  {
    id: 'sinema-oled-55',
    name: 'Sinema OLED 55',
    categoryId: 'televizyon',
    score: 7.8,
    summary: 'Derin siyahlar; film ve konsol oyunları için.',
    specs: { 'Ekran boyutu': '55"', Çözünürlük: '4K', Panel: 'OLED', 'Yenileme hızı': '120 Hz' },
    offers: [o(B, 44990, 19), o(A, 45900, 2)],
    isDemo: true,
  },

  // ---- Küçük ev aleti (5) ----
  {
    id: 'fircin-robot',
    name: 'Fırçın Robot Süpürge',
    categoryId: 'ev-aleti',
    score: 8.1,
    summary: 'Haritalama özellikli, uygulamadan kontrol edilir.',
    specs: { Tür: 'Robot süpürge', Güç: '4000 Pa emiş', Kapasite: '450 ml' },
    offers: [o(A, 8990, 12), o(B, 9490, 40)],
    isDemo: true,
  },
  {
    id: 'kahve-mini',
    name: 'Kahve Mini',
    categoryId: 'ev-aleti',
    score: 7.8,
    summary: 'Filtre kahve makinesi; 6 fincanlık, kompakt.',
    specs: { Tür: 'Filtre kahve makinesi', Güç: '900 W', Kapasite: '0,75 L' },
    offers: [o(C, 1190, 20), o(A, 1249, 5)],
    isDemo: true,
  },
  {
    id: 'airfry-5',
    name: 'AirFry 5',
    categoryId: 'ev-aleti',
    score: 8.4,
    summary: 'Az yağla kızartma; 5 litre, dijital ekran.',
    specs: { Tür: 'Air fryer', Güç: '1700 W', Kapasite: '5 L' },
    offers: [o(B, 2899, 8), o(A, 2990, 1), o(C, 2750, 130)],
    isDemo: true,
  },
  {
    id: 'blend-pro',
    name: 'Blend Pro',
    categoryId: 'ev-aleti',
    score: 7.5,
    summary: 'Güçlü blender; buz kırma ve smoothie için.',
    specs: { Tür: 'Blender', Güç: '1200 W', Kapasite: '1,5 L' },
    offers: [o(A, 1690, 16), o(C, 1750, 66)],
    isDemo: true,
  },
  {
    id: 'utu-buhar',
    name: 'Buharlı Ütü Plus',
    categoryId: 'ev-aleti',
    score: 7.6,
    summary: 'Seramik tabanlı, güçlü buhar püskürtmeli ütü.',
    specs: { Tür: 'Buharlı ütü', Güç: '2600 W' },
    offers: [o(B, 1399, 28), o(A, 1450, 9)],
    isDemo: true,
  },
];
