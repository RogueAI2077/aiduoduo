#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

const errors = [];
const VALID_BRANDS = new Set(['chatgpt', 'claude', 'gemini', 'grok']);
const VALID_CHANNELS = new Set(['web_direct', 'app_store', 'google_play']);
const VALID_ANNUAL_STATUS = new Set(['available', 'not_offered', 'unverified']);
const VALID_PROTOCOLS = new Set([
  'openai-chat',
  'openai-responses',
  'anthropic-messages',
  'gemini-generate-content',
]);

// 1) Exchange rates traceability
const fx = readJson('data/official/exchange-rates.json');
if (!/^\d{4}-\d{2}-\d{2}$/.test(fx.asOf || '')) errors.push('exchange-rates.json missing valid asOf date');
if (!/^https:\/\//.test(fx.sourceUrl || '')) errors.push('exchange-rates.json missing https sourceUrl');
if (!fx.ratesPerUSD || typeof fx.ratesPerUSD.CNY !== 'number' || fx.ratesPerUSD.CNY <= 0) {
  errors.push('exchange-rates.json missing positive CNY rate');
}

// 2) Official subscriptions (evidence & integrity gates, NO arbitrary minimum count!)
const subs = readJson('data/official/subscriptions.json');
const subIds = new Set();
for (const r of subs.records || []) {
  if (subIds.has(r.id)) errors.push(`Duplicate subscription id: ${r.id}`);
  subIds.add(r.id);
  if (r.isDemo !== false) errors.push(`Official record ${r.id} must set isDemo=false`);
  if (!VALID_BRANDS.has(r.brandKey)) errors.push(`Official record ${r.id} invalid brandKey`);
  if (!VALID_CHANNELS.has(r.channel)) errors.push(`Official record ${r.id} invalid channel`);
  if (!VALID_ANNUAL_STATUS.has(r.annualStatus)) errors.push(`Official record ${r.id} invalid annualStatus`);
  if (r.annualStatus === 'available' && (!Number.isInteger(r.annualMinor) || r.annualMinor <= 0)) {
    errors.push(`Official record ${r.id} annualStatus='available' requires positive integer annualMinor`);
  }
  if (r.annualStatus !== 'available' && r.annualMinor !== null) {
    errors.push(`Official record ${r.id} annualStatus='${r.annualStatus}' must have annualMinor=null`);
  }
  if (!/^https:\/\//.test(r.sourceUrl || '')) errors.push(`Official record ${r.id} invalid sourceUrl`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.verifiedAt || '')) errors.push(`Official record ${r.id} invalid verifiedAt`);
  if (r.status === 'verified' && (!r.billingPeriodConfirmed || r.priceKind !== 'exact')) {
    errors.push(`Verified official record ${r.id} must have exact priceKind and billingPeriodConfirmed=true`);
  }
  if (!(r.currency in (fx.ratesPerUSD || {}))) {
    errors.push(`Official record ${r.id} currency ${r.currency} missing from exchange-rates.json`);
  }
}

// 3) Official API prices
const apis = readJson('data/official/api-prices.json');
const apiMap = new Map();
for (const m of apis.models || []) {
  if (apiMap.has(m.id)) errors.push(`Duplicate API model id: ${m.id}`);
  apiMap.set(m.id, m);
  if (!VALID_PROTOCOLS.has(m.protocol)) errors.push(`API model ${m.id} invalid protocol`);
  if (!/^https:\/\//.test(m.sourceUrl || '')) errors.push(`API model ${m.id} invalid sourceUrl`);
  if (m.inputPerMillionUSD < 0 || m.outputPerMillionUSD < 0 || m.cachedInputPerMillionUSD < 0) {
    errors.push(`API model ${m.id} has negative pricing`);
  }
  if (m.cachedInputPerMillionUSD > m.inputPerMillionUSD) {
    errors.push(`API model ${m.id} cached rate exceeds uncached input rate`);
  }
  if (m.batchDiscount !== null && (typeof m.batchDiscount !== 'number' || m.batchDiscount <= 0 || m.batchDiscount >= 1)) {
    errors.push(`API model ${m.id} batchDiscount must be null or in (0, 1)`);
  }
  if (!Number.isInteger(m.contextWindow) || m.contextWindow <= 0) {
    errors.push(`API model ${m.id} invalid contextWindow`);
  }
}

// 4) Demo merchants, offers, and gateways strictly isolated with .example domains
const merchants = readJson('data/demo/merchants.json');
const merchantIds = new Set();
for (const m of merchants.merchants || []) {
  merchantIds.add(m.id);
  if (!m.isDemo) errors.push(`Demo merchant ${m.id} must set isDemo=true`);
  const host = new URL(m.websiteUrl).hostname;
  if (!host.endsWith('.example')) errors.push(`Demo merchant ${m.id} must use .example domain`);
}

const offers = readJson('data/demo/offers.json');
for (const o of offers.offers || []) {
  if (!o.isDemo) errors.push(`Demo offer ${o.id} must set isDemo=true`);
  if (!merchantIds.has(o.merchantId)) errors.push(`Demo offer ${o.id} references unknown merchant ${o.merchantId}`);
  if (!Number.isInteger(o.priceMinor) || o.priceMinor <= 0) errors.push(`Demo offer ${o.id} invalid priceMinor`);
  if (!Number.isInteger(o.minOrder) || o.minOrder < 1) errors.push(`Demo offer ${o.id} invalid minOrder`);
}

const gateways = readJson('data/demo/api-gateways.json');
for (const g of gateways.gateways || []) {
  if (!g.isDemo) errors.push(`Demo gateway ${g.id} must set isDemo=true`);
  for (const field of ['websiteUrl', 'statusUrl']) {
    const host = new URL(g[field]).hostname;
    if (!host.endsWith('.example')) errors.push(`Demo gateway ${g.id} ${field} must use .example domain`);
  }
  for (const p of g.protocols || []) {
    if (!VALID_PROTOCOLS.has(p)) errors.push(`Demo gateway ${g.id} invalid protocol ${p}`);
  }
  for (const [mId, mult] of Object.entries(g.modelMultipliers || {})) {
    if (!apiMap.has(mId)) errors.push(`Demo gateway ${g.id} references unknown model ${mId}`);
    if (typeof mult !== 'number' || mult <= 0) errors.push(`Demo gateway ${g.id} invalid multiplier for ${mId}`);
  }
}

// 5) Sample inspector report
const sampleReport = readJson('data/demo/inspector-sample-report.json');
if (sampleReport.upstreamOrigin !== 'unverified') {
  errors.push('Sample inspector report must set upstreamOrigin="unverified"');
}
if (/\bsk-[A-Za-z0-9_-]{12,}\b/.test(JSON.stringify(sampleReport))) {
  errors.push('Sample inspector report contains raw API key pattern');
}

if (errors.length > 0) {
  console.error('Data verification FAILED:\n' + errors.map((e) => `  - ${e}`).join('\n'));
  process.exit(1);
}

console.log(
  `Data verification PASSED: ${subs.records.length} official subscriptions, ${apis.models.length} official API models, ${merchants.merchants.length} demo merchants, ${offers.offers.length} demo offers, ${gateways.gateways.length} demo gateways (FX ${fx.asOf}).`,
);
