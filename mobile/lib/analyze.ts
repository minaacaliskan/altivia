import { demoAnalyze, MAX_MESSAGE_LENGTH } from '@/lib/demoAnalyze';
import { formatPrice } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { CategoryId } from '@/mocks/products';
import { isOffline } from '@/lib/network';

export { MAX_MESSAGE_LENGTH };

/** Sunucunun anladığı ölçütler (docs/analiz/05-api-sozlesmesi.md · bölüm 2). */
export type Parsed = {
  category: CategoryId | null;
  budget_min: number | null;
  budget_max: number | null;
  currency: 'TRY';
  purposes: string[];
  must_have: string[];
  exclude: string[];
  reference_product: { product_id: string; label: string } | null;
};

export type Clarification = {
  field: 'category' | 'purposes' | 'budget_max';
  question: string;
  options: string[];
};

export type AnalyzeResult = {
  parsed: Parsed;
  clarification: Clarification | null;
  /** Selam, teşekkür gibi ürün dışı mesajlara sunucunun hazır cevabı. */
  reply: string | null;
  source: 'llm' | 'rules' | 'demo';
};

export type AnalyzeFailure = {
  kind: 'offline' | 'timeout' | 'rate' | 'session' | 'server';
  message: string;
};

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  laptop: 'Laptop',
  telefon: 'Telefon',
  kulaklik: 'Kulaklık',
  televizyon: 'Televizyon',
  'ev-aleti': 'Küçük ev aleti',
  makyaj: 'Makyaj',
  'cilt-bakimi': 'Cilt bakımı',
  giyim: 'Giyim',
  ayakkabi: 'Ayakkabı',
};

/** Etiketlerde kategori simgesi. Ekran okuyucu simgeyi okumaz (bkz. ChipLabel.spoken). */
export const CATEGORY_EMOJI: Record<CategoryId, string> = {
  laptop: '💻',
  telefon: '📱',
  kulaklik: '🎧',
  televizyon: '📺',
  'ev-aleti': '🏠',
  makyaj: '💄',
  'cilt-bakimi': '🧴',
  giyim: '👕',
  ayakkabi: '👟',
};

const API_URL = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '');
/** Sunucu toplam 10 sn'de cevap verir; mobil biraz daha bekler (ağ gecikmesi payı). */
const TIMEOUT_MS = 12_000;

export const isApiConfigured = Boolean(API_URL);

export const emptyParsed: Parsed = {
  category: null,
  budget_min: null,
  budget_max: null,
  currency: 'TRY',
  purposes: [],
  must_have: [],
  exclude: [],
  reference_product: null,
};

export type ChipLabel = { text: string; spoken: string };

/** "Şunu anladım" kartındaki etiketler. Düzeltme sonrası yeniden üretildiği için burada tutulur. */
export function buildChipLabels(p: Parsed): ChipLabel[] {
  const out: string[] = [];
  const category = p.category
    ? {
        text: `${CATEGORY_EMOJI[p.category]} ${CATEGORY_LABELS[p.category]}`,
        spoken: CATEGORY_LABELS[p.category],
      }
    : null;
  if (p.budget_min != null) out.push(`≥ ${formatPrice(p.budget_min)}`);
  if (p.budget_max != null) out.push(`≤ ${formatPrice(p.budget_max)}`);
  if (p.purposes.length) out.push(p.purposes.join(', '));
  // Yapay zekâ aynı kelimeyi hem amaç hem özellik sayabilir ("kamera"); etikette bir kez gösterilir.
  const features = p.must_have.filter((x) => !p.purposes.includes(x));
  if (features.length) out.push(features.join(', '));
  if (p.exclude.length) out.push(p.exclude.map((x) => `${x} yok`).join(', '));
  if (p.reference_product) out.push(`Benzer ürün: ${p.reference_product.label}`);
  const rest = [...new Set(out)].map((text) => ({ text, spoken: text }));
  return category ? [category, ...rest] : rest;
}

// --- Sunucudan gelen veri güvenilmez sayılır: biçimi kontrol edilir ------------------------------

const CATEGORIES = Object.keys(CATEGORY_LABELS);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 8) : [];

export function readParsed(raw: unknown): Parsed | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const ref = r.reference_product as Record<string, unknown> | null | undefined;
  return {
    category:
      typeof r.category === 'string' && CATEGORIES.includes(r.category)
        ? (r.category as CategoryId)
        : null,
    budget_min: isNum(r.budget_min) ? r.budget_min : null,
    budget_max: isNum(r.budget_max) ? r.budget_max : null,
    currency: 'TRY',
    purposes: strList(r.purposes),
    must_have: strList(r.must_have),
    exclude: strList(r.exclude),
    reference_product:
      ref && typeof ref.product_id === 'string' && typeof ref.label === 'string'
        ? { product_id: ref.product_id, label: ref.label }
        : null,
  };
}

export function readClarification(raw: unknown): Clarification | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.question !== 'string') return null;
  if (r.field !== 'category' && r.field !== 'purposes' && r.field !== 'budget_max') return null;
  return { field: r.field, question: r.question, options: strList(r.options).slice(0, 4) };
}

export function readReply(raw: unknown): string | null {
  return typeof raw === 'string' && raw.trim() ? raw.slice(0, 300) : null;
}

async function accessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Demo: API adresi tanımlı değilse yalnızca anahtar kelimeye bakan eski demo çözümleyici kullanılır. */
export function analyzeDemo(text: string): AnalyzeResult {
  const d = demoAnalyze(text);
  return {
    parsed: {
      ...emptyParsed,
      category: d.categoryId ?? null,
      budget_max: d.maxBudget ?? null,
      purposes: d.purpose ? [d.purpose.toLocaleLowerCase('tr-TR')] : [],
    },
    clarification: d.clarifyingQuestion
      ? {
          field: 'category',
          question: d.clarifyingQuestion,
          options: ['Laptop', 'Telefon', 'Kulaklık', 'Televizyon'],
        }
      : null,
    reply: null,
    source: 'demo',
  };
}

/** Sunucuya JSON gönderir; hata durumlarını kullanıcıya gösterilecek Türkçe mesaja çevirir. */
export async function postApi(
  path: '/v1/analyze' | '/v1/recommend',
  payload: unknown,
): Promise<{ body: Record<string, unknown> } | AnalyzeFailure> {
  if (!API_URL) return { kind: 'server', message: 'Sunucu adresi tanımlı değil.' };
  if (await isOffline())
    return {
      kind: 'offline',
      message: 'İnternete bağlı değilsin. Bağlantın gelince tekrar dene.',
    };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const token = await accessToken();
    const response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    const body: unknown = await response.json().catch(() => null);

    if (!response.ok) {
      const apiMessage = (body as { error?: { message?: unknown } } | null)?.error?.message;
      const message = typeof apiMessage === 'string' ? apiMessage : null;
      if (response.status === 429)
        return {
          kind: 'rate',
          message: message ?? 'Çok hızlı gidiyorsun. Biraz bekleyip tekrar dene.',
        };
      if (response.status === 401)
        return {
          kind: 'session',
          message: message ?? 'Oturumun süresi dolmuş. Yeniden giriş yap.',
        };
      return {
        kind: 'server',
        message: message ?? 'Şu an cevap veremiyorum. Biraz sonra tekrar dene.',
      };
    }
    if (typeof body !== 'object' || body === null)
      return { kind: 'server', message: 'Cevabı anlayamadım. Biraz sonra tekrar dene.' };
    return { body: body as Record<string, unknown> };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError')
      return { kind: 'timeout', message: 'Cevap gecikti. Tekrar dener misin?' };
    return {
      kind: 'offline',
      message: 'Sunucuya ulaşamadım. İnternet bağlantını kontrol edip tekrar dene.',
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Ortak alanlar (`/analyze` ve `/recommend` cevabında aynı biçimde gelir). */
export function readAnalyzeFields(body: Record<string, unknown>): AnalyzeResult | AnalyzeFailure {
  const parsed = readParsed(body.parsed);
  if (!parsed) return { kind: 'server', message: 'Cevabı anlayamadım. Biraz sonra tekrar dene.' };
  return {
    parsed,
    clarification: readClarification(body.clarification),
    reply: readReply(body.reply),
    source: body.source === 'llm' ? 'llm' : 'rules',
  };
}

export async function analyzeText(
  rawText: string,
  context: Parsed | null,
): Promise<AnalyzeResult | AnalyzeFailure> {
  const text = rawText.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!API_URL) return analyzeDemo(text);
  const outcome = await postApi('/v1/analyze', { text, context });
  return 'kind' in outcome ? outcome : readAnalyzeFields(outcome.body);
}

export function isFailure(r: AnalyzeResult | AnalyzeFailure): r is AnalyzeFailure {
  return 'kind' in r;
}
