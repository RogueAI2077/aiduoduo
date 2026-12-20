import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOfficialApiWorkload,
  compareGatewaysForWorkload,
  evaluateAnnualDecision,
  evaluateCodexUpgrade,
} from '../src/index.js';
import type { ApiGatewayProfile, OfficialApiModel } from '@aiduoduo/price-schema';

test('detects Mexico App Store Claude Pro MX$211 annual inversion and Japan month-12 break-even', () => {
  const mx = evaluateAnnualDecision({
    monthlyMinor: 39900,
    annualMinor: 499900,
    currency: 'MXN',
    plannedMonths: 12,
  });
  assert.equal(mx.annualInversion, true);
  assert.equal(mx.fullYearDeltaMinor, -21100);
  assert.equal(mx.breakEvenMonths, null);

  const jp = evaluateAnnualDecision({
    monthlyMinor: 3000,
    annualMinor: 35000,
    currency: 'JPY',
    plannedMonths: 12,
  });
  assert.equal(jp.annualInversion, false);
  assert.equal(jp.breakEvenMonths, 12);
  assert.equal(jp.fullYearDeltaMinor, 1000);
});

test('handles tie accurately when monthly equals annual cost', () => {
  const tie = evaluateAnnualDecision({
    monthlyMinor: 2000,
    annualMinor: 20000,
    currency: 'USD',
    plannedMonths: 10,
  });
  assert.equal(tie.recommendation, 'tie');
  assert.equal(tie.plannedDeltaMinor, 0);
});

test('verifies corrected Batch discounts (Grok 20% vs Claude 50%) and DeepSeek null Batch', () => {
  const sonnet: OfficialApiModel = {
    id: 'anthropic-claude-sonnet-5-5',
    provider: 'Anthropic',
    model: 'Claude Sonnet 5.5',
    protocol: 'anthropic-messages',
    inputPerMillionUSD: 2.0,
    cachedInputPerMillionUSD: 0.1,
    outputPerMillionUSD: 10.0,
    batchDiscount: 0.5,
    contextWindow: 1_000_000,
    verifiedAt: '2026-12-20',
    sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
  };
  const grok: OfficialApiModel = {
    id: 'xai-grok-4-7',
    provider: 'xAI',
    model: 'Grok 4.7',
    protocol: 'openai-chat',
    inputPerMillionUSD: 2.0,
    cachedInputPerMillionUSD: 0.5,
    outputPerMillionUSD: 6.0,
    batchDiscount: 0.2,
    contextWindow: 500_000,
    verifiedAt: '2026-12-20',
    sourceUrl: 'https://docs.grok.com/developers/pricing',
  };
  const deepseek: OfficialApiModel = {
    id: 'deepseek-v4-pro-peak',
    provider: 'DeepSeek',
    model: 'DeepSeek V4 Pro (峰时)',
    protocol: 'openai-chat',
    inputPerMillionUSD: 1.32,
    cachedInputPerMillionUSD: 0.044,
    outputPerMillionUSD: 3.96,
    batchDiscount: null,
    contextWindow: 1_000_000,
    verifiedAt: '2026-12-20',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing/',
  };

  // 1M input (0% cache) + 200K output, Batch enabled:
  // Sonnet: (2 + 2) * 0.5 = $2.00; Grok: (2 + 1.2) * 0.8 = $2.56; DeepSeek: batchApplied=false => $2.112
  const sCost = calculateOfficialApiWorkload(
    sonnet,
    { inputTokens: 1_000_000, outputTokens: 200_000, cacheHitRatio: 0, useBatch: true },
    6.7032,
  );
  const gCost = calculateOfficialApiWorkload(
    grok,
    { inputTokens: 1_000_000, outputTokens: 200_000, cacheHitRatio: 0, useBatch: true },
    6.7032,
  );
  const dCost = calculateOfficialApiWorkload(
    deepseek,
    { inputTokens: 1_000_000, outputTokens: 200_000, cacheHitRatio: 0, useBatch: true },
    6.7032,
  );
  assert.equal(sCost.totalUSD, 2.0);
  assert.equal(gCost.totalUSD, 2.56);
  assert.equal(sCost.totalUSD < gCost.totalUSD, true);
  assert.equal(dCost.batchApplied, false);
});

test('excludes gateways that do not declare support for benchmark model protocol', () => {
  const sol: OfficialApiModel = {
    id: 'openai-gpt-6-2-sol',
    provider: 'OpenAI',
    model: 'GPT-6.2 Sol',
    protocol: 'openai-responses',
    inputPerMillionUSD: 2.0,
    cachedInputPerMillionUSD: 0.1,
    outputPerMillionUSD: 10.0,
    batchDiscount: 0.5,
    contextWindow: 1_050_000,
    verifiedAt: '2026-12-20',
    sourceUrl: 'https://developers.openai.com/api/docs/pricing',
  };
  const gateways: ApiGatewayProfile[] = [
    {
      id: 'demo-gw-compat',
      name: 'Compatible GW',
      websiteUrl: 'https://a.example',
      statusUrl: 'https://status.a.example',
      protocols: ['openai-responses'],
      upstreamType: 'official_api',
      upstreamLabel: 'Official',
      rechargeCurrency: 'CNY',
      cnyPerUsdCredit: 7.0,
      modelMultipliers: { 'openai-gpt-6-2-sol': 1.0 },
      rateLimitNote: 'demo',
      refundPolicy: 'demo',
      uptime7d: 99.8,
      riskLabels: [],
      affiliatedWithAiduoduo: false,
      verifiedAt: '2026-12-20',
      isDemo: true,
    },
    {
      id: 'demo-gw-incompat',
      name: 'Chat-Only GW',
      websiteUrl: 'https://b.example',
      statusUrl: 'https://status.b.example',
      protocols: ['openai-chat'],
      upstreamType: 'mixed_reseller',
      upstreamLabel: 'Mixed',
      rechargeCurrency: 'CNY',
      cnyPerUsdCredit: 5.5,
      modelMultipliers: { 'openai-gpt-6-2-sol': 0.9 },
      rateLimitNote: 'demo',
      refundPolicy: 'demo',
      uptime7d: 97.4,
      riskLabels: [],
      affiliatedWithAiduoduo: false,
      verifiedAt: '2026-12-20',
      isDemo: true,
    },
  ];
  const res = compareGatewaysForWorkload(
    sol,
    gateways,
    { inputTokens: 1_000_000, outputTokens: 200_000, cacheHitRatio: 0.5 },
    6.7032,
  );
  assert.equal(res.eligible.length, 1);
  assert.equal(res.eligible[0].gatewayId, 'demo-gw-compat');
  assert.equal(res.excluded.length, 1);
  assert.equal(res.excluded[0].gatewayId, 'demo-gw-incompat');
});

test('rejects zero or negative Codex credit unit price cleanly', () => {
  const zero = evaluateCodexUpgrade({
    plusMonthlyUSD: 20,
    extraCreditsPerMonth: 1000,
    usdPer100Credits: 0,
    pro100MonthlyUSD: 100,
    pro200MonthlyUSD: 200,
    cnyPerUsd: 6.7032,
  });
  assert.equal(zero.valid, false);
  assert.equal(zero.equalSpendCreditsForPro100, null);
});
