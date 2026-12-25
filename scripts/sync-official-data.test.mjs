import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectApiDrift,
  evaluateFxUpdate,
  formatFxChangelogEntry,
  parseAnthropicPricingMd,
  parseEcbDailyXml,
  parseZaiPricingMd,
} from './lib/official-sync-core.mjs';

const SAMPLE_ECB_XML = `<?xml version="1.0" encoding="UTF-8"?>
<gesmes:Envelope>
  <Cube>
    <Cube time='2026-12-24'>
      <Cube currency='USD' rate='1.0695'/>
      <Cube currency='JPY' rate='173.21'/>
      <Cube currency='GBP' rate='0.83718'/>
      <Cube currency='CNY' rate='7.1433'/>
      <Cube currency='INR' rate='99.3505'/>
      <Cube currency='BRL' rate='6.0418'/>
      <Cube currency='MXN' rate='21.3220'/>
      <Cube currency='PHP' rate='68.560'/>
    </Cube>
  </Cube>
</gesmes:Envelope>`;

test('parses ECB daily XML into accurate USD-based rates', () => {
  const fx = parseEcbDailyXml(SAMPLE_ECB_XML);
  assert.equal(fx.asOf, '2026-12-24');
  assert.equal(fx.ratesPerUSD.USD, 1);
  assert.equal(fx.ratesPerUSD.CNY, 6.6791);
  assert.equal(fx.ratesPerUSD.EUR, 0.935016);
  assert.equal(fx.ratesPerUSD.JPY, 161.95);
  assert.equal(fx.ratesPerUSD.PHP, 64.1047);
});

test('refuses no-op commits when date is not newer or numbers are identical', () => {
  const base = parseEcbDailyXml(SAMPLE_ECB_XML);
  const sameDate = evaluateFxUpdate(base, base);
  assert.equal(sameDate.shouldUpdate, false);
  assert.equal(sameDate.reason, 'date_not_newer');

  const newerDateSameNumbers = { ...base, asOf: '2026-12-25' };
  const noDelta = evaluateFxUpdate(base, newerDateSameNumbers);
  assert.equal(noDelta.shouldUpdate, false);
  assert.equal(noDelta.reason, 'no_numeric_change');
});

test('triggers sanity guard on implausible single-step FX jump', () => {
  const base = parseEcbDailyXml(SAMPLE_ECB_XML);
  const poisoned = {
    ...base,
    asOf: '2026-12-25',
    ratesPerUSD: { ...base.ratesPerUSD, CNY: 9.5 },
  };
  const res = evaluateFxUpdate(base, poisoned);
  assert.equal(res.shouldUpdate, false);
  assert.equal(res.reason, 'sanity_guard_triggered');
  assert.ok(res.errors[0].includes('CNY'));
});

test('accepts real newer FX delta and formats clean changelog', () => {
  const base = parseEcbDailyXml(SAMPLE_ECB_XML);
  const next = {
    ...base,
    asOf: '2026-12-29',
    ratesPerUSD: { ...base.ratesPerUSD, CNY: 6.6912 },
  };
  const res = evaluateFxUpdate(base, next);
  assert.equal(res.shouldUpdate, true);
  assert.equal(res.changes.length, 1);
  const md = formatFxChangelogEntry(next, res.changes);
  assert.ok(md.includes('## 2026-12-29'));
  assert.ok(md.includes('CNY `6.6791 → 6.6912`'));
});

test('parses official Anthropic & Z.ai Markdown tables and detects real pricing drift + promo expiry', () => {
  const anthropicMd = `
| Model | Base input tokens | 5m cache writes | 1h cache writes | Cache hits and refreshes | Output tokens |
| :---- | :---- | :---- | :---- | :---- | :---- |
| Claude Opus 5.6 | $4 / MTok | $5 / MTok | $8 / MTok | $0.20 / MTok<sup>2</sup> | $20 / MTok |
| Claude Sonnet 5.6 | $1.50 / MTok | $2 / MTok | $3 / MTok | $0.075 / MTok | $8 / MTok |
`;
  const zaiMd = `
| Model | Input | Cached Input | Cached Input Storage | Output |
| :- | :- | :- | :- | :- |
| GLM-5.4 | \\$1.4 | \\$0.26 | Limited-time Free | \\$4.4 |
`;
  const observed = [...parseAnthropicPricingMd(anthropicMd), ...parseZaiPricingMd(zaiMd)];
  assert.equal(observed.length, 3);

  const local = [
    {
      id: 'anthropic-claude-opus-5-6',
      provider: 'Anthropic',
      model: 'Claude Opus 5.6',
      inputPerMillionUSD: 4,
      cachedInputPerMillionUSD: 0.2,
      outputPerMillionUSD: 20,
      sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    },
    {
      id: 'anthropic-claude-sonnet-5-6',
      provider: 'Anthropic',
      model: 'Claude Sonnet 5.6',
      inputPerMillionUSD: 2,
      cachedInputPerMillionUSD: 0.1,
      outputPerMillionUSD: 10,
      sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing',
    },
    {
      id: 'google-gemini-3-8-flash',
      provider: 'Google',
      model: 'Gemini 3.8 Flash',
      inputPerMillionUSD: 0.75,
      cachedInputPerMillionUSD: 0.075,
      outputPerMillionUSD: 3.75,
      promoEndsAt: '2026-12-31',
      sourceUrl: 'https://aistudio.google.com/docs/pricing',
    },
  ];

  const { priceDrifts, promoAlerts } = detectApiDrift(local, observed, '2026-12-28');
  assert.equal(priceDrifts.length, 1);
  assert.equal(priceDrifts[0].id, 'anthropic-claude-sonnet-5-6');
  assert.equal(promoAlerts.length, 1);
  assert.equal(promoAlerts[0].id, 'google-gemini-3-8-flash');
  assert.equal(promoAlerts[0].daysRemaining, 3);
});
