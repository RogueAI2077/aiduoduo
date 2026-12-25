'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { ExchangeRateTable, OfficialSubscriptionRecord } from '@aiduoduo/price-schema';
import {
  evaluateAnnualDecision,
  evaluateCodexUpgrade,
  formatMoney,
  minorToMajor,
} from '@aiduoduo/subscription-math';
import { formatFxSourceLabel } from '@/lib/format-fx';

interface Props {
  slug: 'claude-pro' | 'codex' | 'gemini';
  records: OfficialSubscriptionRecord[];
  fx: ExchangeRateTable;
  initialPreset?: string;
}

export function CompareClient({ slug, records, fx, initialPreset }: Props) {
  const cnyPerUsd = fx.ratesPerUSD.CNY || 6.7032;

  // Claude Pro verified monthly + annual presets
  const claudePresets = useMemo(
    () =>
      records.filter(
        (r) =>
          r.planSlug === 'claude-pro' &&
          r.annualStatus === 'available' &&
          r.monthlyMinor != null &&
          r.annualMinor != null,
      ),
    [records],
  );
  const defaultPreset =
    initialPreset === 'mx-ios'
      ? claudePresets.find((r) => r.region === 'MX') || claudePresets[0]
      : claudePresets[0];
  const [presetId, setPresetId] = useState(defaultPreset?.id || '');
  const [plannedMonths, setPlannedMonths] = useState(12);

  // Codex equal-spend threshold state (explicitly pulls verified Plus/Pro100/Pro200 US web prices; credit rate is user assumption)
  const verifiedPlus = records.find((r) => r.id === 'openai-chatgpt-plus-us-web');
  const verifiedPro100 = records.find((r) => r.id === 'openai-chatgpt-pro-100-us-web');
  const verifiedPro200 = records.find((r) => r.id === 'openai-chatgpt-pro-200-us-web');
  const pro100USD = verifiedPro100?.monthlyMinor != null ? minorToMajor(verifiedPro100.monthlyMinor, 'USD') : 100;
  const pro200USD = verifiedPro200?.monthlyMinor != null ? minorToMajor(verifiedPro200.monthlyMinor, 'USD') : 200;

  const [plusUSD, setPlusUSD] = useState(
    verifiedPlus?.monthlyMinor != null ? minorToMajor(verifiedPlus.monthlyMinor, 'USD') : 20,
  );
  const [extraCredits, setExtraCredits] = useState(1500);
  const [usdPer100, setUsdPer100] = useState(4);

  // Gemini tiers read directly from verified US web official records (never hardcoded!)
  const geminiRecords = useMemo(
    () => records.filter((r) => r.brandKey === 'gemini' && r.region === 'US' && r.channel === 'web_direct'),
    [records],
  );
  const [geminiId, setGeminiId] = useState(
    geminiRecords.find((r) => r.planSlug === 'google-ai-pro')?.id || geminiRecords[0]?.id || '',
  );
  const [familyMembers, setFamilyMembers] = useState(1);
  const [geminiAnnual, setGeminiAnnual] = useState(true);

  const selectedClaude = claudePresets.find((r) => r.id === presetId) || claudePresets[0];
  const claudeDecision =
    selectedClaude && selectedClaude.monthlyMinor != null && selectedClaude.annualMinor != null
      ? evaluateAnnualDecision({
          monthlyMinor: selectedClaude.monthlyMinor,
          annualMinor: selectedClaude.annualMinor,
          currency: selectedClaude.currency,
          plannedMonths,
        })
      : null;

  const codexEval = evaluateCodexUpgrade({
    plusMonthlyUSD: plusUSD,
    extraCreditsPerMonth: extraCredits,
    usdPer100Credits: usdPer100,
    pro100MonthlyUSD: pro100USD,
    pro200MonthlyUSD: pro200USD,
    cnyPerUsd,
  });

  const activeGemini = geminiRecords.find((r) => r.id === geminiId) || geminiRecords[0];
  const activeGeminiMonthlyUSD =
    activeGemini?.monthlyMinor != null ? minorToMajor(activeGemini.monthlyMinor, activeGemini.currency) : 0;
  const activeGeminiAnnualUSD =
    activeGemini?.annualStatus === 'available' && activeGemini.annualMinor != null
      ? minorToMajor(activeGemini.annualMinor, activeGemini.currency)
      : null;
  const geminiEffectiveMonthlyUSD =
    geminiAnnual && activeGeminiAnnualUSD != null ? activeGeminiAnnualUSD / 12 : activeGeminiMonthlyUSD;
  const geminiPerPersonUSD = geminiEffectiveMonthlyUSD / Math.max(1, Math.min(6, familyMembers));

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>
            {slug === 'claude-pro'
              ? 'Claude Pro 月付 vs 年付回本与倒挂测算'
              : slug === 'codex'
                ? 'ChatGPT Plus 加购额度 vs Pro 100/200 等支出临界点测算'
                : 'Google AI (Gemini) 档位月均与官方家庭组分摊测算'}
          </h1>
          <p>
            由纯 MIT 核心包 <code>@aiduoduo/subscription-math</code> 实时计算；套餐月/年费基准来自已核验官方记录，参考汇率采用 {formatFxSourceLabel(fx)}（1 USD = ¥{cnyPerUsd}）。
          </p>
        </div>
        <div className="pill-row">
          <Link href="/compare/claude-pro" className="filter-pill" aria-pressed={slug === 'claude-pro'}>
            Claude Pro 年付测算
          </Link>
          <Link href="/compare/codex" className="filter-pill" aria-pressed={slug === 'codex'}>
            Codex 支出临界测算
          </Link>
          <Link href="/compare/gemini" className="filter-pill" aria-pressed={slug === 'gemini'}>
            Gemini 套餐测算
          </Link>
        </div>
      </div>

      {slug === 'claude-pro' && selectedClaude && claudeDecision && (
        <div className="grid-2">
          <section className="card stack-md">
            <h2 style={{ fontSize: 17 }}>1. 选择官方核验渠道与预计使用月数</h2>
            <div className="field">
              <label htmlFor="claude-preset">官方核验基准渠道（共 {claudePresets.length} 个双周期已核验渠道）</label>
              <select
                id="claude-preset"
                className="select"
                value={selectedClaude.id}
                onChange={(e) => setPresetId(e.target.value)}
              >
                {claudePresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.regionLabel} ({p.region}) · {p.channel === 'web_direct' ? '官网直购' : 'App Store'} · 月付{' '}
                    {formatMoney(p.monthlyMinor!, p.currency)} / 年付 {formatMoney(p.annualMinor!, p.currency)}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="claude-months">你预计实际连续使用：{plannedMonths} 个月</label>
              <input
                id="claude-months"
                type="range"
                min={1}
                max={12}
                value={plannedMonths}
                onChange={(e) => setPlannedMonths(Number(e.target.value))}
              />
              <small>拖动滑块查看提前换模型/退订时的真实盈亏差额。</small>
            </div>

            <div style={{ fontSize: 12, color: 'var(--muted)' }}>
              官方核验来源：
              <a
                href={selectedClaude.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--primary-dark)', textDecoration: 'underline' }}
              >
                {selectedClaude.sourceUrl} ↗
              </a>
            </div>
          </section>

          <section className="card stack-md">
            <div className="pill-row">
              <span
                className={`badge ${
                  claudeDecision.annualInversion
                    ? 'badge-danger'
                    : claudeDecision.recommendation === 'annual'
                      ? 'badge-ok'
                      : claudeDecision.recommendation === 'tie'
                        ? 'badge-warn'
                        : 'badge-purple'
                }`}
              >
                {claudeDecision.annualInversion
                  ? '警示：该区年付价格倒挂'
                  : claudeDecision.recommendation === 'annual'
                    ? '按计划月数：年付更省'
                    : claudeDecision.recommendation === 'tie'
                      ? '月付与年付总支出持平'
                      : '按计划月数：按月更省'}
              </span>
              {claudeDecision.breakEvenMonths && (
                <span className="badge badge-muted">回本临界点：第 {claudeDecision.breakEvenMonths} 个月</span>
              )}
            </div>

            <p style={{ fontSize: 13.5, fontWeight: 600 }}>{claudeDecision.reason}</p>

            <div className="grid-2">
              <div className="callout">
                <div>按月付 {plannedMonths} 个月总计</div>
                <div className="price-purple" style={{ marginTop: 4 }}>
                  {formatMoney(claudeDecision.monthlyTotalMinor, claudeDecision.currency)}
                </div>
              </div>
              <div className="callout">
                <div>一次性年付总计</div>
                <div className="price-purple" style={{ marginTop: 4 }}>
                  {formatMoney(claudeDecision.annualTotalMinor, claudeDecision.currency)}
                </div>
              </div>
            </div>

            <div className="callout callout-warn">
              满 12 个月对比：年付相对连付 12 月{' '}
              <strong>
                {claudeDecision.fullYearDeltaMinor >= 0
                  ? `节省 ${formatMoney(claudeDecision.fullYearDeltaMinor, claudeDecision.currency)}`
                  : `反而多花 ${formatMoney(Math.abs(claudeDecision.fullYearDeltaMinor), claudeDecision.currency)}`}
              </strong>
              。
            </div>
          </section>
        </div>
      )}

      {slug === 'codex' && (
        <div className="grid-2">
          <section className="card stack-md">
            <h2 style={{ fontSize: 17 }}>1. 填入你的支出假设参数</h2>
            <div className="callout callout-warn">
              <strong>口径提示：</strong>Plus ($20)、Pro 100 ($100)、Pro 200 ($200) 来自美区官网标价；下方“每 100 点额外额度单价”为<strong>用户自定义假设参数</strong>（非仓内官方核验单价）。
            </div>
            <div className="field">
              <label htmlFor="cx-plus">ChatGPT Plus 月费基准 (USD)</label>
              <input
                id="cx-plus"
                className="input"
                type="number"
                min={0}
                step="any"
                value={plusUSD}
                onChange={(e) => setPlusUSD(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="cx-credits">假设每月额外加购点数</label>
              <input
                id="cx-credits"
                className="input"
                type="number"
                min={0}
                step="any"
                value={extraCredits}
                onChange={(e) => setExtraCredits(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="cx-rate">假设每 100 点单价 (USD，必须大于 0)</label>
              <input
                id="cx-rate"
                className="input"
                type="number"
                min={0.01}
                step="any"
                value={usdPer100}
                onChange={(e) => setUsdPer100(Number(e.target.value))}
              />
            </div>
          </section>

          <section className="card stack-md">
            <h2 style={{ fontSize: 17 }}>2. 等支出临界点估算（不含额度权益折算）</h2>
            {!codexEval.valid ? (
              <div className="callout" style={{ background: 'var(--danger-bg)', color: 'var(--danger-ink)' }}>
                请输入非负月费/点数，以及大于 0 的每百点假设单价。
              </div>
            ) : (
              <>
                <div className="grid-3">
                  <div className="callout">
                    <div>Plus + 假设加购</div>
                    <div className="price-purple">${codexEval.plusPlusCreditsUSD}</div>
                    <small>约 ¥{codexEval.plusPlusCreditsCNY}</small>
                  </div>
                  <div className="callout">
                    <div>官方 Pro 100</div>
                    <div className="price-purple">${pro100USD}</div>
                    <small>约 ¥{codexEval.pro100CNY}</small>
                  </div>
                  <div className="callout">
                    <div>官方 Pro 200</div>
                    <div className="price-purple">${pro200USD}</div>
                    <small>约 ¥{codexEval.pro200CNY}</small>
                  </div>
                </div>
                <div className="callout callout-ok">
                  在每百点假设单价 ${usdPer100} 下：仅按账面月支出对比，当月加购达到{' '}
                  <strong>{codexEval.equalSpendCreditsForPro100} 点</strong> 时总支出追平 Pro 100；达到{' '}
                  <strong>{codexEval.equalSpendCreditsForPro200} 点</strong> 时追平 Pro 200。是否值得升级仍需结合 OpenAI 官方最新各档位用量上限与速率表综合判断。
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {slug === 'gemini' && activeGemini && (
        <div className="grid-2">
          <section className="card stack-md">
            <h2 style={{ fontSize: 17 }}>1. 选择已核验的 Google AI 官方档位</h2>
            <div className="field">
              <label htmlFor="gm-tier">官方套餐档位（直接读取已核验美区官网数据）</label>
              <select
                id="gm-tier"
                className="select"
                value={activeGemini.id}
                onChange={(e) => setGeminiId(e.target.value)}
              >
                {geminiRecords.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.product} ({formatMoney(g.monthlyMinor!, g.currency)}/月
                    {g.annualStatus === 'available' && g.annualMinor != null
                      ? ` 或 ${formatMoney(g.annualMinor, g.currency)}/年`
                      : ''}
                    {g.storageLabel ? ` · ${g.storageLabel}` : ''})
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="gm-fam">官方 Google Family 共同使用人数（1–6 人）</label>
              <input
                id="gm-fam"
                type="range"
                min={1}
                max={6}
                value={familyMembers}
                onChange={(e) => setFamilyMembers(Number(e.target.value))}
              />
              <small>当前人数：{familyMembers} 人（仅计算官方允许的家庭成员共享场景）。</small>
            </div>
            {activeGeminiAnnualUSD != null && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                <input
                  type="checkbox"
                  checked={geminiAnnual}
                  onChange={(e) => setGeminiAnnual(e.target.checked)}
                />
                按年付 ${activeGeminiAnnualUSD} 折算月均成本
              </label>
            )}
          </section>

          <section className="card stack-md">
            <h2 style={{ fontSize: 17 }}>2. 折算月均成本</h2>
            <div className="grid-2">
              <div className="callout">
                <div>整套月均成本{activeGemini.storageLabel ? `（含 ${activeGemini.storageLabel} 存储）` : ''}</div>
                <div className="price-purple">${geminiEffectiveMonthlyUSD.toFixed(2)} / 月</div>
                <small>约 ¥{(geminiEffectiveMonthlyUSD * cnyPerUsd).toFixed(1)} / 月</small>
              </div>
              <div className="callout">
                <div>{familyMembers} 人家庭人均成本</div>
                <div className="price-purple">${geminiPerPersonUSD.toFixed(2)} / 人 / 月</div>
                <small>约 ¥{(geminiPerPersonUSD * cnyPerUsd).toFixed(1)} / 人 / 月</small>
              </div>
            </div>
            <p style={{ fontSize: 12, color: 'var(--muted)' }}>
              核验来源：
              <a
                href={activeGemini.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--primary-dark)', textDecoration: 'underline' }}
              >
                {activeGemini.sourceUrl} ↗
              </a>
              ；家庭组具体可共享权益以 Google One 官方最新条款为准。
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
