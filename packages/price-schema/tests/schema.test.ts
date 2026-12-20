import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isComparableOfficialRecord,
  sortOffersTransparently,
  validateDemoMerchant,
  validateInspectorReport,
  validateOfficialSubscription,
  type DemoOffer,
  type OfficialSubscriptionRecord,
} from '../src/index.js';

test('excludes inferred or unconfirmed prices from lowest-price eligibility', () => {
  const exact: OfficialSubscriptionRecord = {
    id: 'anthropic-claude-pro-mx-ios',
    vendor: 'Anthropic',
    brandKey: 'claude',
    product: 'Claude Pro',
    planSlug: 'claude-pro',
    region: 'MX',
    regionLabel: '墨西哥',
    channel: 'app_store',
    currency: 'MXN',
    monthlyMinor: 39900,
    annualMinor: 499900,
    annualStatus: 'available',
    taxIncluded: true,
    priceKind: 'exact',
    billingPeriodConfirmed: true,
    sourceUrl: 'https://apps.apple.com/mx/app/claude-by-anthropic/id6473753684',
    verifiedAt: '2026-12-20',
    status: 'verified',
    isDemo: false,
  };
  assert.equal(validateOfficialSubscription(exact).valid, true);
  assert.equal(isComparableOfficialRecord(exact), true);
  assert.equal(isComparableOfficialRecord({ ...exact, priceKind: 'inferred' }), false);
  assert.equal(isComparableOfficialRecord({ ...exact, billingPeriodConfirmed: false }), false);
});

test('keeps in-stock offers ahead of out-of-stock offers in all sort modes', () => {
  const base: Omit<DemoOffer, 'id' | 'priceMinor' | 'stockStatus' | 'updatedAt'> = {
    merchantId: 'demo-merchant-01',
    brandKey: 'chatgpt',
    planSlug: 'chatgpt-plus',
    productName: 'ChatGPT Plus',
    billingCycle: 'monthly',
    currency: 'CNY',
    minOrder: 1,
    merchantStatedAftersales: true,
    aftersalesNote: 'demo',
    deliveryMode: 'official-subscription-assist',
    disclosureNote: 'demo',
    isDemo: true,
  };
  const rows: DemoOffer[] = [
    { ...base, id: 'o-high', priceMinor: 15000, stockStatus: 'in_stock', updatedAt: '2026-12-20T07:00:00Z' },
    { ...base, id: 'o-oos', priceMinor: 10000, stockStatus: 'out_of_stock', updatedAt: '2026-12-20T09:00:00Z' },
    { ...base, id: 'o-low', priceMinor: 13600, stockStatus: 'in_stock', updatedAt: '2026-12-20T08:00:00Z' },
  ];
  assert.deepEqual(
    sortOffersTransparently(rows, 'price-asc').map((x) => x.id),
    ['o-low', 'o-high', 'o-oos'],
  );
  assert.deepEqual(
    sortOffersTransparently(rows, 'recent').map((x) => x.id),
    ['o-low', 'o-high', 'o-oos'],
  );
});

test('rejects malformed partial inspector reports and raw credentials', () => {
  assert.equal(
    validateDemoMerchant({
      id: 'demo-merchant-01',
      name: 'Demo',
      channelType: 'platform-store',
      websiteUrl: 'https://real-shop.com',
      aftersalesSummary: 'demo',
      disclosureLevel: 'verified-demo',
      operatingSince: '2025-01',
      isDemo: true,
    }).valid,
    false,
  );
  assert.equal(
    validateInspectorReport({
      schemaVersion: '1.1.0',
      tool: '@aiduoduo/api-inspector',
      upstreamOrigin: 'unverified',
      checks: [{}],
    }).valid,
    false,
  );
  assert.equal(
    validateInspectorReport({
      schemaVersion: '1.1.0',
      tool: '@aiduoduo/api-inspector',
      toolVersion: '1.0.0',
      generatedAt: '2026-12-20T08:30:00Z',
      target: { baseUrl: 'https://api.example/v1', protocol: 'openai-chat', requestedModel: 'gpt-6.2-sol' },
      verdict: 'compatible',
      upstreamOrigin: 'unverified',
      disclaimer: 'Protocol inspection cannot prove upstream authorization.',
      summary: {
        httpStatus: 200,
        declaredModel: 'gpt-6.2-sol',
        modelNameMatches: true,
        firstByteMs: 100,
        ttftMs: 120,
        totalLatencyMs: 300,
        streamingSupported: true,
        usageFieldsComplete: true,
        jsonTextOutputPassed: true,
      },
      checks: [{ id: 'c1', label: 'bad', status: 'pass', detail: 'sk-1234567890abcdefghijklmnop' }],
    }).valid,
    false,
  );
});
