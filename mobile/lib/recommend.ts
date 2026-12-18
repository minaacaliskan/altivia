import {
  analyzeDemo,
  analyzeText,
  isFailure,
  isApiConfigured,
  MAX_MESSAGE_LENGTH,
  postApi,
  readAnalyzeFields,
  type AnalyzeFailure,
  type AnalyzeResult,
  type Parsed,
} from '@/lib/analyze';

/** Öneri cevabı (docs/analiz/05-api-sozlesmesi.md · bölüm 3). Fiyat ve ürün bilgisi yalnızca katalogdan gelir. */
export type Recommendation = {
  rank: number;
  isBest: boolean;
  product: {
    id: string;
    categoryId: string;
    brand: string;
    modelName: string;
    variant: string | null;
    isDemo: boolean;
  };
  offer: {
    storeName: string;
    price: number;
    currency: string;
    url: string;
    checkedAt: string;
    isStale: boolean;
    source: string;
    isDemo: boolean;
  };
  scores: {
    fp: number;
    fpPartial: boolean;
    suitability: number | null;
    efficiency: number;
    similarity: number | null;
  };
  savings: number | null;
  reason: {
    summary: string;
    highlights: string[];
    weaknesses: string[];
    budgetRemaining: number | null;
    missing: string[];
  };
};

export type RecommendResult = AnalyzeResult & {
  recommendations: Recommendation[];
  reference: { productId: string; label: string; price: number } | null;
  cheapest: number | null;
  /** LLM yetişmedi / kuralı bozdu → gerekçeler şablonla yazıldı ("Hızlı sonuç gösteriliyor"). */
  fallbackUsed: boolean;
  /** Öneriler alınamadıysa (ör. ürün listesine ulaşılamadı) kullanıcıya gösterilecek kısa not. */
  recsError?: string;
};

// --- Sunucudan gelen veri güvenilmez sayılır: biçimi kontrol edilir, bozuk öneri atlanır -------

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown, max = 200): string | null =>
  typeof v === 'string' && v.trim() ? v.slice(0, max) : null;
const strList = (v: unknown, limit: number): string[] =>
  Array.isArray(v)
    ? v
        .filter((x): x is string => typeof x === 'string')
        .slice(0, limit)
        .map((x) => x.slice(0, 120))
    : [];

function readRecommendation(raw: unknown): Recommendation | null {
  if (!isObj(raw) || !isObj(raw.product) || !isObj(raw.best_offer) || !isObj(raw.scores))
    return null;
  const p = raw.product;
  const o = raw.best_offer;
  const s = raw.scores;
  const r = isObj(raw.reason) ? raw.reason : {};
  const id = str(p.id, 64);
  const modelName = str(p.model_name, 120);
  const price = num(o.price);
  const fp = num(s.fp);
  const url = str(o.url, 500);
  // Satıcı bağlantısı yalnızca https ise kabul edilir (izinli alan adı kontrolü ürün sayfasında yapılır).
  if (
    !id ||
    !modelName ||
    price === null ||
    price <= 0 ||
    fp === null ||
    !url?.startsWith('https://')
  )
    return null;
  const budget = isObj(r.budget_fit) ? num(r.budget_fit.remaining) : null;
  return {
    rank: num(raw.rank) ?? 0,
    isBest: raw.is_best === true,
    product: {
      id,
      categoryId: str(p.category_id, 40) ?? '',
      brand: str(p.brand, 80) ?? '',
      modelName,
      variant: str(p.variant, 80),
      isDemo: p.is_demo !== false,
    },
    offer: {
      storeName: str(o.store_name, 80) ?? 'Satıcı',
      price,
      currency: str(o.currency, 3) ?? 'TRY',
      url,
      checkedAt: str(o.checked_at, 40) ?? '',
      isStale: o.is_stale === true,
      source: str(o.source, 80) ?? '',
      // Emin değilsek demo say: gerçek fiyat izlenimi vermemek daha güvenli.
      isDemo: o.is_demo !== false,
    },
    scores: {
      fp: Math.max(0, Math.min(100, Math.round(fp))),
      fpPartial: s.fp_partial === true,
      suitability: num(s.suitability),
      efficiency: num(s.efficiency) ?? 0,
      similarity: num(s.similarity),
    },
    savings: isObj(raw.savings) ? num(raw.savings.amount) : null,
    reason: {
      summary: str(r.summary, 240) ?? '',
      highlights: strList(r.highlights, 2),
      weaknesses: strList(r.weaknesses, 2),
      budgetRemaining: budget,
      missing: strList(r.missing, 8),
    },
  };
}

function readRecommend(body: Obj): RecommendResult | AnalyzeFailure {
  const base = readAnalyzeFields(body);
  if ('kind' in base) return base;
  const recs = Array.isArray(body.recommendations)
    ? body.recommendations
        .slice(0, 5)
        .map(readRecommendation)
        .filter((x): x is Recommendation => x !== null)
    : [];
  const ref = isObj(body.reference) ? body.reference : null;
  const refOffer = ref && isObj(ref.best_offer) ? ref.best_offer : null;
  const refId = ref ? str(ref.product_id, 64) : null;
  const refLabel = ref ? str(ref.label, 120) : null;
  const refPrice = refOffer ? num(refOffer.price) : null;
  return {
    ...base,
    recommendations: recs,
    reference:
      refId && refLabel && refPrice ? { productId: refId, label: refLabel, price: refPrice } : null,
    cheapest: isObj(body.cheapest_in_category) ? num(body.cheapest_in_category.price) : null,
    fallbackUsed: body.fallback_used === true,
  };
}

/** API adresi yoksa (demo) öneri yapılmaz; asistan eski demo çözümleyiciyle çalışır. */
function demoResult(text: string): RecommendResult {
  return {
    ...analyzeDemo(text),
    recommendations: [],
    reference: null,
    cheapest: null,
    fallbackUsed: false,
  };
}

/** Serbest metinle öneri: sunucu önce isteği çözümler, ölçütler tamsa önerir. */
export async function recommendText(
  rawText: string,
  context: Parsed | null,
): Promise<RecommendResult | AnalyzeFailure> {
  const text = rawText.trim().slice(0, MAX_MESSAGE_LENGTH);
  if (!isApiConfigured) return demoResult(text);
  const outcome = await postApi('/v1/recommend', { text, context });
  if (!('kind' in outcome)) return readRecommend(outcome.body);
  // Sunucu hatasında (ör. ürün listesine ulaşılamadı) en azından anlaşılan ölçütleri göster.
  if (outcome.kind !== 'server') return outcome;
  const analysis = await analyzeText(text, context);
  if (isFailure(analysis)) return outcome;
  return {
    ...analysis,
    recommendations: [],
    reference: null,
    cheapest: null,
    fallbackUsed: false,
    recsError: outcome.message,
  };
}

/** Kullanıcı ölçütleri düzeltince: çözümleme atlanır (daha hızlı). */
export async function recommendParsed(parsed: Parsed): Promise<RecommendResult | AnalyzeFailure> {
  if (!isApiConfigured) return { kind: 'server', message: 'Öneri için sunucu gerekli.' };
  const outcome = await postApi('/v1/recommend', { parsed });
  return 'kind' in outcome ? outcome : readRecommend(outcome.body);
}

/** ISO tarihten "3 saat önce" için saat farkı; okunamazsa null. */
export function hoursSince(iso: string, now: number = Date.now()): number | null {
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.max(0, (now - t) / 3_600_000) : null;
}
