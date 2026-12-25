#!/usr/bin/env node
/**
 * Real-diff-only official FX sync & official API pricing drift monitor.
 *
 * Usage:
 *   node scripts/sync-official-data.mjs --check
 *   node scripts/sync-official-data.mjs --write-fx --report-path /tmp/sync-report.md
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ECB_DAILY_XML_URL,
  FRANKFURTER_USD_URL,
  detectApiDrift,
  evaluateFxUpdate,
  formatFxChangelogEntry,
  parseAnthropicPricingMd,
  parseEcbDailyXml,
  parseFrankfurterJson,
  parseZaiPricingMd,
} from './lib/official-sync-core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fxPath = path.join(root, 'data/official/exchange-rates.json');
const apiPath = path.join(root, 'data/official/api-prices.json');
const changelogPath = path.join(root, 'docs/DATA_CHANGELOG.md');

const args = new Set(process.argv.slice(2));
const writeFx = args.has('--write-fx');
const reportIdx = process.argv.indexOf('--report-path');
const reportPath = reportIdx !== -1 ? process.argv[reportIdx + 1] : null;
const todayIso = new Date().toISOString().slice(0, 10);

async function fetchText(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'aiduoduo-community-sync/1.0 (+https://github.com/RogueAI2077/aiduoduo)',
        Accept: 'application/xml, text/markdown, text/plain, application/json, */*',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLatestFx() {
  try {
    const xml = await fetchText(ECB_DAILY_XML_URL);
    return parseEcbDailyXml(xml);
  } catch (ecbErr) {
    console.warn(`[fx] Primary ECB XML failed (${ecbErr.message}), falling back to Frankfurter...`);
    const jsonText = await fetchText(FRANKFURTER_USD_URL);
    return parseFrankfurterJson(JSON.parse(jsonText));
  }
}

function prependChangelog(entryMarkdown) {
  const header = `# Official Dataset Changelog\n\n> Automated real-diff-only log for \`data/official/\`. Entries are appended **only** when official central bank FX rates or primary-source vendor pricing genuinely change—zero empty commits.\n\n`;
  if (!fs.existsSync(changelogPath)) {
    fs.writeFileSync(changelogPath, `${header}${entryMarkdown}`, 'utf8');
    return;
  }
  const existing = fs.readFileSync(changelogPath, 'utf8');
  if (existing.includes(entryMarkdown.split('\n')[0])) {
    return;
  }
  const marker = '\n## ';
  const firstHeading = existing.indexOf(marker);
  if (firstHeading === -1) {
    fs.writeFileSync(changelogPath, `${existing.trimEnd()}\n\n${entryMarkdown}`, 'utf8');
  } else {
    const before = existing.slice(0, firstHeading).trimEnd();
    const after = existing.slice(firstHeading + 1);
    fs.writeFileSync(changelogPath, `${before}\n\n${entryMarkdown}\n${after}`, 'utf8');
  }
}

async function run() {
  const currentFx = JSON.parse(fs.readFileSync(fxPath, 'utf8'));
  const apiDoc = JSON.parse(fs.readFileSync(apiPath, 'utf8'));
  const reportLines = [`# Official Data Sync Report (${todayIso})`, ''];

  // 1. Official Central Bank FX check
  let fxUpdated = false;
  let fxAsOf = currentFx.asOf;
  try {
    const nextFx = await fetchLatestFx();
    const evalResult = evaluateFxUpdate(currentFx, nextFx);
    if (evalResult.shouldUpdate) {
      fxAsOf = nextFx.asOf;
      const finalFx = {
        asOf: nextFx.asOf,
        capturedAt: todayIso,
        baseCurrency: 'USD',
        direction: nextFx.direction,
        sourceName: nextFx.sourceName,
        sourceUrl: nextFx.sourceUrl,
        note: nextFx.note,
        ratesPerUSD: nextFx.ratesPerUSD,
      };
      reportLines.push(`## FX Rates: UPDATED (${currentFx.asOf} -> ${nextFx.asOf})`);
      reportLines.push(`- Changed currencies: ${evalResult.changes.length}`);
      if (writeFx) {
        fs.writeFileSync(fxPath, `${JSON.stringify(finalFx, null, 2)}\n`, 'utf8');
        prependChangelog(formatFxChangelogEntry(finalFx, evalResult.changes));
        fxUpdated = true;
      }
      console.log(
        `[fx] ${writeFx ? 'UPDATED' : 'WOULD UPDATE'} ${currentFx.asOf} -> ${nextFx.asOf} (${evalResult.changes.length} currency deltas).`,
      );
    } else {
      reportLines.push(`## FX Rates: NO-OP (${evalResult.reason})`);
      reportLines.push(`- Current asOf: \`${currentFx.asOf}\`, Latest official: \`${nextFx.asOf}\``);
      if (evalResult.errors.length > 0) {
        reportLines.push(`- Guard errors: ${evalResult.errors.join('; ')}`);
      }
      console.log(`[fx] NO-OP (${evalResult.reason}): current=${currentFx.asOf}, latest=${nextFx.asOf}`);
    }
  } catch (err) {
    reportLines.push(`## FX Rates: FETCH WARNING`);
    reportLines.push(`- ${err.message}`);
    console.warn(`[fx] Fetch failed (keeping existing dataset untouched): ${err.message}`);
  }

  reportLines.push('');

  // 2. Official API pricing drift check (non-destructive; never blindly overwrites)
  const observed = [];
  const probeStatus = [];
  const probes = [
    {
      name: 'Anthropic',
      url: 'https://platform.claude.com/docs/en/about-claude/pricing.md',
      parser: parseAnthropicPricingMd,
    },
    {
      name: 'Z.ai',
      url: 'https://docs.z.ai/guides/overview/pricing.md',
      parser: parseZaiPricingMd,
    },
  ];

  for (const probe of probes) {
    try {
      const md = await fetchText(probe.url);
      const parsed = probe.parser(md);
      observed.push(...parsed);
      probeStatus.push(`- ${probe.name}: verified ${parsed.length} tracked model rows from official Markdown`);
    } catch (err) {
      probeStatus.push(`- ${probe.name}: probe skipped (${err.message})`);
    }
  }

  const { priceDrifts, promoAlerts } = detectApiDrift(apiDoc.models, observed, todayIso);
  reportLines.push('## Official API Pricing Monitor');
  reportLines.push(...probeStatus);

  if (priceDrifts.length > 0) {
    reportLines.push('');
    reportLines.push('### Price Drifts Detected (Manual Verification Required)');
    for (const d of priceDrifts) {
      const detail = d.diffs.map((x) => `${x.field}: ${x.local} -> ${x.observed}`).join(', ');
      reportLines.push(`- **${d.provider} ${d.model}** (\`${d.id}\`): ${detail} ([source](${d.sourceUrl}))`);
    }
  } else {
    reportLines.push('- Price drifts detected: **0** (all probed official rates match local dataset)');
  }

  if (promoAlerts.length > 0) {
    reportLines.push('');
    reportLines.push('### Promotional Pricing Deadlines');
    for (const p of promoAlerts) {
      const status = p.daysRemaining < 0 ? `EXPIRED ${Math.abs(p.daysRemaining)}d ago` : `ends in ${p.daysRemaining}d`;
      reportLines.push(
        `- **${p.provider} ${p.model}** (\`${p.id}\`): promo \`${p.promoEndsAt}\` (${status}) ([source](${p.sourceUrl}))`,
      );
    }
  }

  const reportText = `${reportLines.join('\n')}\n`;
  if (reportPath) {
    fs.writeFileSync(reportPath, reportText, 'utf8');
  }

  // Emit GitHub Actions outputs when running in Actions
  if (process.env.GITHUB_OUTPUT) {
    const driftFlag = priceDrifts.length > 0 || promoAlerts.length > 0 ? 'true' : 'false';
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `fx_updated=${fxUpdated}\nfx_as_of=${fxAsOf}\ndrift_detected=${driftFlag}\ndrift_count=${priceDrifts.length}\npromo_alert_count=${promoAlerts.length}\n`,
    );
  }

  console.log(
    `[api-monitor] Probed ${observed.length} official rows, ${priceDrifts.length} price drifts, ${promoAlerts.length} promo alerts.`,
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
