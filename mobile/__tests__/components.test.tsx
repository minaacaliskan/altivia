import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';

import { Button } from '@/components/Button';
import { CriteriaCard } from '@/components/CriteriaCard';
import { PriceChange } from '@/components/PriceChange';
import { PriceRow } from '@/components/PriceRow';
import { RecommendationCard } from '@/components/RecommendationCard';
import { ScoreBar } from '@/components/ScoreBar';
import type { Recommendation } from '@/lib/recommend';
import { palettes, type ThemeScheme } from '@/theme/theme';
import { ThemeProvider } from '@/theme/ThemeProvider';

let mockScheme: ThemeScheme = 'dark';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme,
}));
// Ağ ve cihaz modülleri bu testlerde gerekmez.
jest.mock('@/lib/supabase', () => ({ supabase: null, isSupabaseConfigured: false }));

function render(ui: ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<ThemeProvider>{ui}</ThemeProvider>);
  });
  return tree;
}

/** Ekranda görünen bütün metin */
const textOf = (tree: ReactTestRenderer) => {
  const walk = (n: unknown): string =>
    typeof n === 'string'
      ? n
      : Array.isArray(n)
        ? n.map(walk).join(' ')
        : n && typeof n === 'object'
          ? walk((n as { children?: unknown }).children)
          : '';
  return walk(tree.toJSON()).replace(/\s+/g, ' ');
};

/** Ekran okuyucunun söyleyeceği bütün etiketler */
const labelsOf = (tree: ReactTestRenderer) => [
  ...new Set(
    tree.root
      .findAll((n) => typeof n.props.accessibilityLabel === 'string')
      .map((n) => n.props.accessibilityLabel as string),
  ),
];

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Verilen metnin ekrandaki rengi */
const colorOfText = (tree: ReactTestRenderer, text: string) => {
  const node = tree.root.findAll(
    (n) => (n.type as unknown) === 'Text' && n.props.children === text,
  )[0];
  return StyleSheet.flatten(node.props.style).color as string;
};

const item: Recommendation = {
  rank: 1,
  isBest: true,
  product: { id: 'p1', modelName: 'Mira Ultra', variant: '256 GB', isDemo: true },
  offer: {
    price: 18500,
    currency: 'TRY',
    storeName: 'Örnek Mağaza',
    checkedAt: new Date(Date.now() - 3 * 3600e3).toISOString(),
    isStale: false,
    isDemo: true,
    source: 'demo',
  },
  scores: { fp: 64, fpPartial: false, suitability: 60, efficiency: 80, similarity: 0.82 },
  savings: 4000,
  reason: {
    summary: 'Bütçene uyuyor.',
    budgetRemaining: 1500,
    highlights: ['RAM: 12 GB'],
    weaknesses: ['Ağırlık'],
    missing: [],
  },
} as unknown as Recommendation;

beforeEach(() => {
  mockScheme = 'dark';
});

describe('PriceRow', () => {
  test('demo fiyat etiketlidir ve "Güncel" görünmez', () => {
    const tree = render(<PriceRow store="A" price={24999} checkedHoursAgo={3} isBest />);
    expect(textOf(tree)).toContain('24.999 TL');
    expect(textOf(tree)).toContain('3 saat önce kontrol edildi');
    expect(textOf(tree)).toContain('Demo veri');
    expect(textOf(tree)).not.toContain('Güncel');
  });

  test('eski fiyat uyarılı gösterilir, "En düşük" rozeti almaz', () => {
    const tree = render(
      <PriceRow store="A" price={100} checkedHoursAgo={200} isDemo={false} isBest />,
    );
    expect(textOf(tree)).toContain('güncel olmayabilir');
    expect(textOf(tree)).not.toContain('En düşük');
  });
});

test('PriceChange: yön yalnızca renkle değil metinle de verilir', () => {
  expect(textOf(render(<PriceChange before={20000} now={18800} since="Eklediğinden beri" />))).toBe(
    '↓ Eklediğinden beri 1.200 TL düştü',
  );
  expect(textOf(render(<PriceChange before={100} now={150} since="x" />))).toContain('arttı');
  expect(render(<PriceChange now={150} since="x" />).toJSON()).toBeNull();
});

describe('Button', () => {
  const pressable = (tree: ReactTestRenderer) =>
    tree.root.findAll((n) => n.props.accessibilityRole === 'button' && n.props.onPress)[0];

  test('dokununca çalışır, pasifken durumu ekran okuyucuya bildirir', () => {
    const onPress = jest.fn();
    const on = pressable(render(<Button label="Kaydet" onPress={onPress} />));
    act(() => on.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    const off = pressable(render(<Button label="Kaydet" onPress={onPress} disabled />));
    expect(off.props.disabled).toBe(true);
    expect(off.props.accessibilityState).toEqual({ disabled: true });
  });

  test.each(['dark', 'light'] as const)('dolu düğmelerde yazı okunur (%s tema)', (scheme) => {
    mockScheme = scheme;
    for (const variant of ['primary', 'danger'] as const) {
      const tree = render(<Button label="Sil" variant={variant} onPress={() => {}} />);
      expect(contrast(colorOfText(tree, 'Sil'), palettes[scheme][variant])).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });
});

describe('ekran okuyucu puanı doğru sırayla söyler', () => {
  test('ScoreBar', () => {
    expect(labelsOf(render(<ScoreBar score={6.4} />))).toContain(
      'Fiyat performans puanı: 10 üzerinden 6.4',
    );
  });
  test('öneri kartı', () => {
    expect(labelsOf(render(<RecommendationCard item={item} />))).toContain(
      'Fiyat performans puanı 10 üzerinden 6.4',
    );
  });
});

describe('RecommendationCard', () => {
  test('fiyat, tasarruf, gerekçe, zayıf yön ve demo etiketi görünür', () => {
    const text = textOf(render(<RecommendationCard item={item} referenceLabel="X Pro" />));
    for (const part of [
      'En mantıklı seçim',
      '18.500 TL',
      '4.000 TL tasarruf',
      '%82 benzer',
      'Demo veri',
      '1.500 TL altında',
      'X Pro modeline göre 4.000 TL daha uygun',
      'RAM: 12 GB',
      'Ağırlık',
    ])
      expect(text).toContain(part);
  });

  test.each(['dark', 'light'] as const)('"Neden bu ürün?" okunur (%s tema)', (scheme) => {
    mockScheme = scheme;
    const tree = render(<RecommendationCard item={item} />);
    expect(
      contrast(colorOfText(tree, 'Neden bu ürün?'), palettes[scheme].surface),
    ).toBeGreaterThanOrEqual(4.5);
  });
});

test.each([
  ['llm', true],
  ['rules', false],
  ['demo', false],
] as const)(
  '"Yapay zekâ ile anlaşıldı" yalnızca dil modeli cevap verdiyse görünür (%s)',
  (source, shown) => {
    const tree = render(
      <CriteriaCard
        parsed={{
          category: 'laptop',
          budget_min: null,
          budget_max: 25000,
          purposes: ['ders'],
          must_have: [],
          exclude: [],
          currency: 'TRY',
          reference_product: null,
        }}
        clarification={null}
        source={source}
        matchCount={1}
        onEdit={() => {}}
        onAnswer={() => {}}
        onShowResults={() => {}}
      />,
    );
    expect(textOf(tree).includes('Yapay zekâ ile anlaşıldı')).toBe(shown);
  },
);
