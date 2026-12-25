/**
 * Pure core logic for official FX synchronization (ECB primary / Frankfurter fallback)
 * and non-destructive official API pricing drift monitoring.
 *
 * Design invariant:
 *   NEVER emit an empty or timestamp-only update. Only flag `shouldUpdate = true`
 *   when the official publication date strictly advances AND at least one tracked
 *   numeric rate actually changes within strict sanity bounds.
 */

export const ECB_DAILY_XML_URL =
  'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
export const FRANKFURTER_USD_URL =
  'https://api.frankfurter.dev/v1/latest?base=USD';

/** Core currencies required by existing verified subscription records. */
export const REQUIRED_CORE_CURRENCIES = [
  'USD',
  'CNY',
  'JPY',
  'GBP',
  'EUR',
  'MXN',
  'INR',
  'BRL',
];

/** Extended currencies tracked from ECB for global subscription comparisons. */
export const TRACKED_CURRENCIES = [
  'USD',
  'CNY',
  'JPY',
  'GBP',
  'EUR',
  'MXN',
  'INR',
  'BRL',
  'PHP',
  'TRY',
  'AUD',
  'CAD',
  'HKD',
  'KRW',
  'SGD',
  'THB',
  'MYR',
  'IDR',
  'CHF',
  'ZAR',
];

export function roundFxRate(value) {
  if (value < 1) return Number(value.toFixed(6));
  if (value >= 100) return Number(value.toFixed(2));
  return Number(value.toFixed(4));
}

/**
 * Parse official ECB eurofxref-daily.xml into USD-based ratesPerUSD.
 */
export function parseEcbDailyXml(xmlText) {
  const dateMatch = xmlText.match(/<Cube\s+time=['"](\d{4}-\d{2}-\d{2})['"]\s*>/i);
  if (!dateMatch) {
    throw new Error('ECB XML missing publication date (<Cube time="YYYY-MM-DD">)');
  }
  const asOf = dateMatch[1];

  const eurRates = { EUR: 1 };
  const cubeRegex = /<Cube\s+currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]\s*\/>/gi;
  let m;
  while ((m = cubeRegex.exec(xmlText)) !== null) {
    const code = m[1].toUpperCase();
    const rate = Number(m[2]);
    if (Number.isFinite(rate) && rate > 0) {
      eurRates[code] = rate;
    }
  }

  const usdPerEur = eurRates.USD;
  if (!usdPerEur || usdPerEur <= 0) {
    throw new Error('ECB XML missing valid USD/EUR reference rate');
  }

  const ratesPerUSD = { USD: 1 };
  for (const code of TRACKED_CURRENCIES) {
    if (code === 'USD') continue;
    if (code === 'EUR') {
      ratesPerUSD.EUR = roundFxRate(1 / usdPerEur);
    } else if (eurRates[code] != null) {
      ratesPerUSD[code] = roundFxRate(eurRates[code] / usdPerEur);
    }
  }

  return {
    asOf,
    baseCurrency: 'USD',
    direction: 'currency_units_per_1_usd',
    sourceName: 'European Central Bank (ECB) Euro Foreign Exchange Reference Rates',
    sourceUrl: ECB_DAILY_XML_URL,
    note: `Derived from official ECB daily EUR reference rates published on ${asOf} (USD/EUR = ${usdPerEur}). Cross-rate formula: units_per_USD = units_per_EUR / USD_per_EUR; EUR_per_USD = 1 / USD_per_EUR.`,
    ratesPerUSD,
  };
}

/**
 * Parse Frankfurter API JSON (ECB mirror) fallback into USD-based ratesPerUSD.
 */
export function parseFrankfurterJson(payload) {
  if (!payload || typeof payload !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(payload.date || '')) {
    throw new Error('Frankfurter response missing valid date');
  }
  const incoming = payload.rates || {};
  const ratesPerUSD = { USD: 1 };
  for (const code of TRACKED_CURRENCIES) {
    if (code === 'USD') continue;
    const val = Number(incoming[code]);
    if (Number.isFinite(val) && val > 0) {
      ratesPerUSD[code] = roundFxRate(val);
    }
  }
  return {
    asOf: payload.date,
    baseCurrency: 'USD',
    direction: 'currency_units_per_1_usd',
    sourceName: 'European Central Bank (ECB) via Frankfurter Reference Feed',
    sourceUrl: ECB_DAILY_XML_URL,
    note: `Derived from ECB daily reference rates (${payload.date}) via open-source Frankfurter mirror.`,
    ratesPerUSD,
  };
}

/**
 * Real-diff-only & sanity-guarded evaluator for FX updates.
 * Rejects stale/duplicate dates, zero-delta runs, missing core currencies, or >20% jumps.
 */
export function evaluateFxUpdate(currentFx, nextFx, maxSingleStepJumpRatio = 0.2) {
  if (!nextFx || !/^\d{4}-\d{2}-\d{2}$/.test(nextFx.asOf || '')) {
    return { shouldUpdate: false, reason: 'invalid_next_date', changes: [], errors: ['Invalid next asOf date'] };
  }

  const errors = [];
  if (!nextFx.ratesPerUSD || nextFx.ratesPerUSD.USD !== 1) {
    errors.push('ratesPerUSD.USD must equal 1');
  }
  for (const code of REQUIRED_CORE_CURRENCIES) {
    const val = nextFx.ratesPerUSD?.[code];
    if (typeof val !== 'number' || !Number.isFinite(val) || val <= 0) {
      errors.push(`Missing or non-positive core currency: ${code}`);
    }
  }
  if (errors.length > 0) {
    return { shouldUpdate: false, reason: 'validation_failed', changes: [], errors };
  }

  if (currentFx?.asOf && nextFx.asOf <= currentFx.asOf) {
    return {
      shouldUpdate: false,
      reason: 'date_not_newer',
      changes: [],
      errors: [],
    };
  }

  const prevRates = currentFx?.ratesPerUSD || {};
  const changes = [];
  for (const [code, nextVal] of Object.entries(nextFx.ratesPerUSD)) {
    const prevVal = prevRates[code];
    if (prevVal == null) {
      changes.push({ currency: code, prev: null, next: nextVal, pctDelta: null });
      continue;
    }
    const diff = Math.abs(nextVal - prevVal);
    if (diff > 1e-9) {
      const pctDelta = (nextVal - prevVal) / prevVal;
      if (
        REQUIRED_CORE_CURRENCIES.includes(code) &&
        Math.abs(pctDelta) > maxSingleStepJumpRatio
      ) {
        errors.push(
          `Sanity guard triggered: ${code} jumped ${(pctDelta * 100).toFixed(2)}% (${prevVal} -> ${nextVal})`,
        );
      }
      changes.push({ currency: code, prev: prevVal, next: nextVal, pctDelta });
    }
  }

  if (errors.length > 0) {
    return { shouldUpdate: false, reason: 'sanity_guard_triggered', changes, errors };
  }

  if (changes.length === 0) {
    return { shouldUpdate: false, reason: 'no_numeric_change', changes: [], errors: [] };
  }

  return { shouldUpdate: true, reason: 'updated', changes, errors: [] };
}

function parseUsdNumber(cell) {
  const cleaned = String(cell || '').replace(/\\|\*/g, '').trim();
  const m = cleaned.match(/\$\s*([0-9]+(?:\.[0-9]+)?)/);
  return m ? Number(m[1]) : null;
}

/**
 * Parse Anthropic official pricing Markdown table (platform.claude.com/docs/en/about-claude/pricing.md).
 */
export function parseAnthropicPricingMd(mdText) {
  const MAP = [
    { id: 'anthropic-claude-fable-5-2', match: /^Claude Fable 5\.2$/i },
    { id: 'anthropic-claude-opus-5-6', match: /^Claude Opus 5\.6$/i },
    { id: 'anthropic-claude-opus-5-5', match: /^Claude Opus 5\.5$/i },
    { id: 'anthropic-claude-sonnet-5-6', match: /^Claude Sonnet 5\.6$/i },
    { id: 'anthropic-claude-sonnet-5-5', match: /^Claude Sonnet 5\.5$/i },
    { id: 'anthropic-claude-haiku-5-5', match: /^Claude Haiku 5\.5 \(for prompts up to 100,000 tokens\)$/i },
  ];

  const observed = [];
  for (const line of mdText.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const cols = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (cols.length < 6) continue;
    const modelName = cols[0];
    const target = MAP.find((entry) => entry.match.test(modelName));
    if (!target) continue;

    const inputPerMillionUSD = parseUsdNumber(cols[1]);
    const cachedInputPerMillionUSD = parseUsdNumber(cols[4]);
    const outputPerMillionUSD = parseUsdNumber(cols[5]);
    if (
      inputPerMillionUSD != null &&
      cachedInputPerMillionUSD != null &&
      outputPerMillionUSD != null
    ) {
      observed.push({
        id: target.id,
        source: 'Anthropic official pricing.md',
        inputPerMillionUSD,
        cachedInputPerMillionUSD,
        outputPerMillionUSD,
      });
    }
  }
  return observed;
}

/**
 * Parse Z.ai official pricing Markdown table (docs.z.ai/guides/overview/pricing.md).
 */
export function parseZaiPricingMd(mdText) {
  const MAP = [
    { id: 'zai-glm-5-4', match: /^GLM-5\.4$/i },
    { id: 'zai-glm-5-3-flashx', match: /^GLM-5\.3-FlashX$/i },
    { id: 'zai-glm-5-3-flash', match: /^GLM-5\.3-Flash$/i },
  ];

  const observed = [];
  for (const line of mdText.split(/\r?\n/)) {
    if (!line.trim().startsWith('|')) continue;
    const cols = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (cols.length < 5) continue;
    const modelName = cols[0];
    const target = MAP.find((entry) => entry.match.test(modelName));
    if (!target) continue;

    const inputPerMillionUSD = parseUsdNumber(cols[1]);
    const cachedInputPerMillionUSD = parseUsdNumber(cols[2]);
    const outputPerMillionUSD = parseUsdNumber(cols[4]);
    if (
      inputPerMillionUSD != null &&
      cachedInputPerMillionUSD != null &&
      outputPerMillionUSD != null
    ) {
      observed.push({
        id: target.id,
        source: 'Z.ai official pricing.md',
        inputPerMillionUSD,
        cachedInputPerMillionUSD,
        outputPerMillionUSD,
      });
    }
  }
  return observed;
}

/**
 * Detect genuine API pricing drift and upcoming/expired promotional dates.
 */
export function detectApiDrift(localModels, observedSnapshots, todayIso) {
  const localMap = new Map(localModels.map((m) => [m.id, m]));
  const priceDrifts = [];

  for (const obs of observedSnapshots) {
    const local = localMap.get(obs.id);
    if (!local) continue;
    const diffs = [];
    for (const field of ['inputPerMillionUSD', 'cachedInputPerMillionUSD', 'outputPerMillionUSD']) {
      if (Math.abs((local[field] ?? 0) - (obs[field] ?? 0)) > 1e-6) {
        diffs.push({ field, local: local[field], observed: obs[field] });
      }
    }
    if (diffs.length > 0) {
      priceDrifts.push({
        id: local.id,
        model: local.model,
        provider: local.provider,
        source: obs.source,
        sourceUrl: local.sourceUrl,
        diffs,
      });
    }
  }

  const promoAlerts = [];
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isFinite(todayMs)) {
    for (const m of localModels) {
      if (!m.promoEndsAt) continue;
      const endMs = Date.parse(`${m.promoEndsAt}T00:00:00Z`);
      if (!Number.isFinite(endMs)) continue;
      const daysRemaining = Math.round((endMs - todayMs) / 86_400_000);
      if (daysRemaining <= 5) {
        promoAlerts.push({
          id: m.id,
          model: m.model,
          provider: m.provider,
          promoEndsAt: m.promoEndsAt,
          daysRemaining,
          sourceUrl: m.sourceUrl,
        });
      }
    }
  }

  return { priceDrifts, promoAlerts };
}

/**
 * Format a concise Markdown changelog section for an accepted FX update.
 */
export function formatFxChangelogEntry(nextFx, changes) {
  const coreChanges = changes.filter(
    (c) => REQUIRED_CORE_CURRENCIES.includes(c.currency) && c.currency !== 'USD' && c.prev != null,
  );
  const addedCodes = changes.filter((c) => c.prev == null).map((c) => c.currency);

  const summaryParts = coreChanges.map((c) => {
    const sign = c.pctDelta >= 0 ? '+' : '';
    return `${c.currency} \`${c.prev} → ${c.next}\` (${sign}${(c.pctDelta * 100).toFixed(2)}%)`;
  });

  const lines = [
    `## ${nextFx.asOf} — Official ECB Reference FX Sync`,
    '',
    `- **Source**: [${nextFx.sourceName}](${nextFx.sourceUrl})`,
  ];
  if (summaryParts.length > 0) {
    lines.push(`- **Core FX Deltas (per 1 USD)**: ${summaryParts.join(' · ')}`);
  }
  if (addedCodes.length > 0) {
    lines.push(`- **Newly Added ECB Currencies**: ${addedCodes.map((c) => `\`${c}\``).join(', ')}`);
  }
  lines.push('');
  return lines.join('\n');
}
