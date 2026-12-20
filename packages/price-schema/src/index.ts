export type BrandKey = 'chatgpt' | 'claude' | 'gemini' | 'grok';
export type OfficialChannel = 'web_direct' | 'app_store' | 'google_play';
export type PriceKind = 'exact' | 'inferred';
export type AnnualStatus = 'available' | 'not_offered' | 'unverified';
export type BillingCycle = 'monthly' | 'annual';
export type ApiProtocol =
  | 'openai-chat'
  | 'openai-responses'
  | 'anthropic-messages'
  | 'gemini-generate-content';

export interface OfficialSubscriptionRecord {
  id: string;
  vendor: string;
  brandKey: BrandKey;
  product: string;
  planSlug: string;
  region: string;
  regionLabel: string;
  channel: OfficialChannel;
  currency: string;
  monthlyMinor: number | null;
  annualMinor: number | null;
  annualStatus: AnnualStatus;
  taxIncluded: boolean;
  priceKind: PriceKind;
  billingPeriodConfirmed: boolean;
  sourceUrl: string;
  verifiedAt: string;
  status: 'verified' | 'uncertain';
  isDemo: false;
  storageLabel?: string;
  notes?: string;
}

export interface OfficialApiModel {
  id: string;
  provider: string;
  model: string;
  protocol: ApiProtocol;
  inputPerMillionUSD: number;
  cachedInputPerMillionUSD: number;
  outputPerMillionUSD: number;
  batchDiscount: number | null;
  contextWindow: number;
  pricingConditions?: string;
  promoEndsAt?: string;
  verifiedAt: string;
  sourceUrl: string;
  notes?: string;
}

export interface ExchangeRateTable {
  asOf: string;
  capturedAt?: string;
  baseCurrency: 'USD';
  direction?: string;
  sourceName?: string;
  sourceUrl: string;
  note: string;
  ratesPerUSD: Record<string, number>;
}

export interface DemoMerchant {
  id: string;
  name: string;
  channelType: 'platform-store' | 'independent-store';
  websiteUrl: string;
  aftersalesSummary: string;
  disclosureLevel: 'verified-demo' | 'standard-demo';
  operatingSince: string;
  isDemo: true;
}

export interface DemoOffer {
  id: string;
  merchantId: string;
  brandKey: BrandKey;
  planSlug: string;
  productName: string;
  billingCycle: BillingCycle;
  currency: string;
  priceMinor: number;
  minOrder: number;
  stockStatus: 'in_stock' | 'out_of_stock';
  merchantStatedAftersales: boolean;
  aftersalesNote: string;
  deliveryMode: 'official-subscription-assist' | 'official-team-seat';
  disclosureNote: string;
  updatedAt: string;
  isDemo: true;
}

export interface ApiGatewayProfile {
  id: string;
  name: string;
  websiteUrl: string;
  statusUrl: string;
  protocols: ApiProtocol[];
  upstreamType: 'official_api' | 'cloud_partner' | 'mixed_reseller' | 'undisclosed';
  upstreamLabel: string;
  rechargeCurrency: 'CNY' | 'USD';
  cnyPerUsdCredit: number;
  modelMultipliers: Record<string, number>;
  rateLimitNote: string;
  refundPolicy: string;
  uptime7d: number | null;
  riskLabels: string[];
  affiliatedWithAiduoduo: boolean;
  verifiedAt: string;
  isDemo: boolean;
}

export type InspectorVerdict =
  | 'compatible'
  | 'partial'
  | 'incompatible'
  | 'failed'
  | 'insufficient_evidence';

export interface InspectorCheckResult {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail' | 'skip';
  detail: string;
}

export interface InspectorReport {
  schemaVersion: '1.1.0';
  tool: '@aiduoduo/api-inspector';
  toolVersion: string;
  isSample?: boolean;
  generatedAt: string;
  target: {
    baseUrl: string;
    protocol: ApiProtocol;
    requestedModel: string;
  };
  verdict: InspectorVerdict;
  upstreamOrigin: 'unverified';
  disclaimer: string;
  summary: {
    httpStatus: number | null;
    declaredModel: string | null;
    modelNameMatches: boolean | null;
    firstByteMs: number | null;
    ttftMs: number | null;
    totalLatencyMs: number | null;
    streamingSupported: boolean | null;
    usageFieldsComplete: boolean | null;
    jsonTextOutputPassed: boolean | null;
  };
  checks: InspectorCheckResult[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export interface PriceSourceAdapter<TInput = unknown, TRecord = OfficialSubscriptionRecord> {
  id: string;
  sourceType: 'official' | 'merchant' | 'gateway';
  normalize(input: TInput): TRecord[];
  validate(record: TRecord): ValidationResult;
}

const VALID_PROTOCOLS = new Set<string>([
  'openai-chat',
  'openai-responses',
  'anthropic-messages',
  'gemini-generate-content',
]);
const VALID_VERDICTS = new Set<string>([
  'compatible',
  'partial',
  'incompatible',
  'failed',
  'insufficient_evidence',
]);
const VALID_CHECK_STATUS = new Set<string>(['pass', 'warn', 'fail', 'skip']);

export function isHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function isReservedExampleUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.example') || parsed.hostname === 'example.com')
    );
  } catch {
    return false;
  }
}

export function isComparableOfficialRecord(record: OfficialSubscriptionRecord): boolean {
  return (
    record.status === 'verified' &&
    record.priceKind === 'exact' &&
    record.billingPeriodConfirmed === true &&
    (record.monthlyMinor !== null || record.annualMinor !== null)
  );
}

/**
 * Transparent deterministic sorting:
 * 1. In-stock comparable offers always precede out-of-stock rows;
 * 2. User-selected order (unit price ascending/descending or update time);
 * 3. Deterministic ID tie-breaker.
 */
export function sortOffersTransparently(
  offers: DemoOffer[],
  order: 'price-asc' | 'price-desc' | 'recent' = 'price-asc',
): DemoOffer[] {
  return [...offers].sort((a, b) => {
    const stockRankA = a.stockStatus === 'in_stock' ? 0 : 1;
    const stockRankB = b.stockStatus === 'in_stock' ? 0 : 1;
    if (stockRankA !== stockRankB) return stockRankA - stockRankB;
    if (order === 'recent') {
      const diff = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      if (diff !== 0) return diff;
    }
    const priceDiff =
      order === 'price-desc' ? b.priceMinor - a.priceMinor : a.priceMinor - b.priceMinor;
    if (priceDiff !== 0) return priceDiff;
    return a.id.localeCompare(b.id);
  });
}

export function sortMerchantsDeterministically(merchants: DemoMerchant[]): DemoMerchant[] {
  return [...merchants].sort((a, b) => a.name.localeCompare(b.name, 'zh-CN') || a.id.localeCompare(b.id));
}

export function validateOfficialSubscription(record: OfficialSubscriptionRecord): ValidationResult {
  const errors: string[] = [];
  if (!record.id || record.id.length < 3) errors.push('id must be at least 3 chars');
  if (!isHttpsUrl(record.sourceUrl)) errors.push('sourceUrl must be a valid https URL');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(record.verifiedAt)) errors.push('verifiedAt must be YYYY-MM-DD');
  if (record.isDemo !== false) errors.push('official subscription must have isDemo=false');
  if (record.monthlyMinor !== null && (!Number.isInteger(record.monthlyMinor) || record.monthlyMinor < 0)) {
    errors.push('monthlyMinor must be a non-negative integer or null');
  }
  if (record.annualMinor !== null && (!Number.isInteger(record.annualMinor) || record.annualMinor < 0)) {
    errors.push('annualMinor must be a non-negative integer or null');
  }
  if (record.annualStatus === 'available' && record.annualMinor === null) {
    errors.push('annualStatus="available" requires non-null annualMinor');
  }
  return { valid: errors.length === 0, errors };
}

export function validateDemoMerchant(merchant: DemoMerchant): ValidationResult {
  const errors: string[] = [];
  if (!merchant.isDemo) errors.push('demo merchant must have isDemo=true');
  if (!merchant.id.startsWith('demo-merchant-')) errors.push('demo merchant id must start with demo-merchant-');
  if (!isReservedExampleUrl(merchant.websiteUrl)) {
    errors.push('demo merchant websiteUrl must use a reserved .example domain');
  }
  return { valid: errors.length === 0, errors };
}

export function validateInspectorReport(input: unknown): ValidationResult {
  const errors: string[] = [];
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { valid: false, errors: ['report must be a JSON object'] };
  }
  const raw = JSON.stringify(input);
  if (raw.length > 131_072) {
    return { valid: false, errors: ['report exceeds 128 KiB size cap'] };
  }
  if (
    /\bsk-[A-Za-z0-9_-]{12,}\b|\bAIza[0-9A-Za-z_-]{16,}\b|\bBearer\s+[A-Za-z0-9._-]{16,}\b/i.test(
      raw,
    )
  ) {
    errors.push('report appears to contain a raw credential token and must be redacted');
  }

  const r = input as Record<string, unknown>;
  if (r.schemaVersion !== '1.1.0') errors.push('schemaVersion must be "1.1.0"');
  if (r.tool !== '@aiduoduo/api-inspector') errors.push('tool must be "@aiduoduo/api-inspector"');
  if (r.upstreamOrigin !== 'unverified') errors.push('upstreamOrigin must remain "unverified"');
  if (typeof r.verdict !== 'string' || !VALID_VERDICTS.has(r.verdict)) {
    errors.push('invalid verdict enum');
  }
  if (typeof r.generatedAt !== 'string' || !Number.isFinite(Date.parse(r.generatedAt))) {
    errors.push('generatedAt must be a valid ISO timestamp');
  }
  if (typeof r.disclaimer !== 'string' || r.disclaimer.length < 10 || r.disclaimer.length > 600) {
    errors.push('disclaimer must be a valid non-empty string');
  }

  const target = r.target as Record<string, unknown> | undefined;
  if (!target || typeof target !== 'object') {
    errors.push('target object is required');
  } else {
    if (typeof target.baseUrl !== 'string' || target.baseUrl.length > 260) {
      errors.push('target.baseUrl must be a bounded string');
    }
    if (typeof target.protocol !== 'string' || !VALID_PROTOCOLS.has(target.protocol)) {
      errors.push('target.protocol must be a supported protocol enum');
    }
    if (typeof target.requestedModel !== 'string' || !target.requestedModel.trim() || target.requestedModel.length > 120) {
      errors.push('target.requestedModel must be a non-empty bounded string');
    }
  }

  const summary = r.summary as Record<string, unknown> | undefined;
  if (!summary || typeof summary !== 'object') {
    errors.push('summary object is required');
  } else {
    for (const numField of ['httpStatus', 'firstByteMs', 'ttftMs', 'totalLatencyMs']) {
      const val = summary[numField];
      if (val !== null && (typeof val !== 'number' || !Number.isFinite(val) || val < 0)) {
        errors.push(`summary.${numField} must be a non-negative finite number or null`);
      }
    }
  }

  if (!Array.isArray(r.checks) || r.checks.length === 0 || r.checks.length > 20) {
    errors.push('checks must contain 1..20 entries');
  } else {
    for (const [idx, item] of r.checks.entries()) {
      if (!item || typeof item !== 'object') {
        errors.push(`checks[${idx}] must be an object`);
        continue;
      }
      const c = item as Record<string, unknown>;
      if (typeof c.id !== 'string' || !c.id.trim() || c.id.length > 64) {
        errors.push(`checks[${idx}].id invalid`);
      }
      if (typeof c.label !== 'string' || !c.label.trim() || c.label.length > 120) {
        errors.push(`checks[${idx}].label invalid`);
      }
      if (typeof c.status !== 'string' || !VALID_CHECK_STATUS.has(c.status)) {
        errors.push(`checks[${idx}].status must be pass|warn|fail|skip`);
      }
      if (typeof c.detail !== 'string' || c.detail.length > 400) {
        errors.push(`checks[${idx}].detail invalid`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
