import type {
  ApiGatewayProfile,
  ExchangeRateTable,
  OfficialApiModel,
} from '@aiduoduo/price-schema';

export const CURRENCY_EXPONENT: Record<string, number> = {
  USD: 2,
  CNY: 2,
  EUR: 2,
  GBP: 2,
  MXN: 2,
  INR: 2,
  BRL: 2,
  JPY: 0,
};

export function currencyExponent(currency: string): number {
  return CURRENCY_EXPONENT[currency.toUpperCase()] ?? 2;
}

export function minorToMajor(minor: number, currency: string): number {
  const exp = currencyExponent(currency);
  return minor / 10 ** exp;
}

export function formatMoney(minor: number, currency: string, locale = 'zh-CN'): string {
  const exp = currencyExponent(currency);
  const value = minorToMajor(minor, currency);
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: exp === 0 ? 0 : Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: exp,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(exp)}`;
  }
}

export function convertMajor(
  amountMajor: number,
  fromCurrency: string,
  toCurrency: string,
  fx: ExchangeRateTable,
): number | null {
  const from = fromCurrency.toUpperCase();
  const to = toCurrency.toUpperCase();
  if (from === to) return amountMajor;
  const fromPerUsd = fx.ratesPerUSD[from];
  const toPerUsd = fx.ratesPerUSD[to];
  if (!fromPerUsd || !toPerUsd) return null;
  return (amountMajor / fromPerUsd) * toPerUsd;
}

export function convertMinorToTargetMajor(
  minor: number,
  fromCurrency: string,
  toCurrency: string,
  fx: ExchangeRateTable,
): number | null {
  return convertMajor(minorToMajor(minor, fromCurrency), fromCurrency, toCurrency, fx);
}

export interface AnnualDecisionInput {
  monthlyMinor: number;
  annualMinor: number;
  currency: string;
  plannedMonths: number;
}

export interface AnnualDecisionResult {
  currency: string;
  plannedMonths: number;
  monthlyTotalMinor: number;
  annualTotalMinor: number;
  twelveMonthTotalMinor: number;
  annualInversion: boolean;
  fullYearDeltaMinor: number;
  plannedDeltaMinor: number;
  breakEvenMonths: number | null;
  effectiveAnnualMonthlyMinor: number;
  recommendation: 'monthly' | 'annual' | 'tie';
  reason: string;
}

export function evaluateAnnualDecision(input: AnnualDecisionInput): AnnualDecisionResult {
  const months = Math.max(1, Math.min(12, Math.round(input.plannedMonths)));
  const monthlyTotalMinor = input.monthlyMinor * months;
  const annualTotalMinor = input.annualMinor;
  const twelveMonthTotalMinor = input.monthlyMinor * 12;
  const fullYearDeltaMinor = twelveMonthTotalMinor - annualTotalMinor;
  const annualInversion = annualTotalMinor > twelveMonthTotalMinor;
  const plannedDeltaMinor = monthlyTotalMinor - annualTotalMinor;
  const breakEvenMonths =
    annualInversion || input.monthlyMinor <= 0
      ? null
      : Math.ceil(annualTotalMinor / input.monthlyMinor);
  const effectiveAnnualMonthlyMinor = Math.round(annualTotalMinor / 12);

  let recommendation: 'monthly' | 'annual' | 'tie' = 'tie';
  let reason = '按当前计划月数，月付与年付总支出持平。';

  if (annualInversion) {
    recommendation = 'monthly';
    reason = '该渠道出现“年付倒挂”：连付 12 个月总价低于年付标价，建议按月订阅。';
  } else if (plannedDeltaMinor > 0) {
    recommendation = 'annual';
    reason = `按计划使用 ${months} 个月计算，年付比月付更省；回本临界点为第 ${breakEvenMonths} 个月。`;
  } else if (plannedDeltaMinor < 0) {
    recommendation = 'monthly';
    reason = `计划使用 ${months} 个月未到年付回本点（第 ${breakEvenMonths} 个月），按月更灵活且省钱。`;
  }

  return {
    currency: input.currency,
    plannedMonths: months,
    monthlyTotalMinor,
    annualTotalMinor,
    twelveMonthTotalMinor,
    annualInversion,
    fullYearDeltaMinor,
    plannedDeltaMinor,
    breakEvenMonths,
    effectiveAnnualMonthlyMinor,
    recommendation,
    reason,
  };
}

export interface ApiWorkloadInput {
  inputTokens: number;
  outputTokens: number;
  cacheHitRatio: number;
  useBatch?: boolean;
}

export interface OfficialApiWorkloadCost {
  modelId: string;
  provider: string;
  model: string;
  uncachedInputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  batchApplied: boolean;
  totalUSD: number;
  totalCNY: number;
}

export function calculateOfficialApiWorkload(
  model: OfficialApiModel,
  workload: ApiWorkloadInput,
  cnyPerUsd: number,
): OfficialApiWorkloadCost {
  const safeInput = Math.max(0, Number.isFinite(workload.inputTokens) ? workload.inputTokens : 0);
  const safeOutput = Math.max(0, Number.isFinite(workload.outputTokens) ? workload.outputTokens : 0);
  const ratio = Math.max(0, Math.min(1, Number.isFinite(workload.cacheHitRatio) ? workload.cacheHitRatio : 0));
  const cachedInputTokens = Math.round(safeInput * ratio);
  const uncachedInputTokens = Math.max(0, safeInput - cachedInputTokens);
  const batchApplied = Boolean(workload.useBatch && model.batchDiscount != null && model.batchDiscount > 0);
  const discount = batchApplied ? 1 - (model.batchDiscount as number) : 1;

  const inputCost = (uncachedInputTokens / 1_000_000) * model.inputPerMillionUSD;
  const cacheCost = (cachedInputTokens / 1_000_000) * model.cachedInputPerMillionUSD;
  const outputCost = (safeOutput / 1_000_000) * model.outputPerMillionUSD;
  const totalUSD =
    Math.round(((inputCost + cacheCost + outputCost) * discount + Number.EPSILON) * 10_000) / 10_000;
  const totalCNY = Math.round((totalUSD * cnyPerUsd + Number.EPSILON) * 100) / 100;

  return {
    modelId: model.id,
    provider: model.provider,
    model: model.model,
    uncachedInputTokens,
    cachedInputTokens,
    outputTokens: safeOutput,
    batchApplied,
    totalUSD,
    totalCNY,
  };
}

export interface GatewayWorkloadComparison {
  gatewayId: string;
  gatewayName: string;
  upstreamLabel: string;
  modelMultiplier: number;
  cnyPerUsdCredit: number;
  officialTotalCNY: number;
  gatewayTotalCNY: number;
  effectiveRatioVsOfficial: number | null;
  deltaCNY: number;
  uptime7d: number | null;
  riskLabels: string[];
  affiliatedWithAiduoduo: boolean;
}

export interface ExcludedGateway {
  gatewayId: string;
  gatewayName: string;
  reason: string;
}

export interface GatewayComparisonResult {
  eligible: GatewayWorkloadComparison[];
  excluded: ExcludedGateway[];
}

/**
 * Only gateways explicitly declaring support for the benchmark model's required
 * protocol AND a valid positive multiplier are admitted to the ranked list.
 */
export function compareGatewaysForWorkload(
  model: OfficialApiModel,
  gateways: ApiGatewayProfile[],
  workload: ApiWorkloadInput,
  officialCnyPerUsd: number,
): GatewayComparisonResult {
  const official = calculateOfficialApiWorkload(model, workload, officialCnyPerUsd);
  const eligible: GatewayWorkloadComparison[] = [];
  const excluded: ExcludedGateway[] = [];

  for (const gw of gateways) {
    if (!gw.protocols.includes(model.protocol)) {
      excluded.push({
        gatewayId: gw.id,
        gatewayName: gw.name,
        reason: `未声明支持当前基准模型所需协议（${model.protocol}）`,
      });
      continue;
    }
    const mult = gw.modelMultipliers[model.id];
    if (typeof mult !== 'number' || !Number.isFinite(mult) || mult <= 0) {
      excluded.push({
        gatewayId: gw.id,
        gatewayName: gw.name,
        reason: '未披露当前基准模型的有效计费倍率',
      });
      continue;
    }
    const billedUsdCredits = official.totalUSD * mult;
    const gatewayTotalCNY =
      Math.round((billedUsdCredits * gw.cnyPerUsdCredit + Number.EPSILON) * 100) / 100;
    const effectiveRatioVsOfficial =
      official.totalCNY > 0
        ? Math.round((gatewayTotalCNY / official.totalCNY + Number.EPSILON) * 1000) / 1000
        : null;
    const deltaCNY = Math.round((gatewayTotalCNY - official.totalCNY + Number.EPSILON) * 100) / 100;
    eligible.push({
      gatewayId: gw.id,
      gatewayName: gw.name,
      upstreamLabel: gw.upstreamLabel,
      modelMultiplier: mult,
      cnyPerUsdCredit: gw.cnyPerUsdCredit,
      officialTotalCNY: official.totalCNY,
      gatewayTotalCNY,
      effectiveRatioVsOfficial,
      deltaCNY,
      uptime7d: gw.uptime7d,
      riskLabels: gw.riskLabels,
      affiliatedWithAiduoduo: gw.affiliatedWithAiduoduo,
    });
  }

  eligible.sort((a, b) => a.gatewayTotalCNY - b.gatewayTotalCNY || a.gatewayId.localeCompare(b.gatewayId));
  excluded.sort((a, b) => a.gatewayId.localeCompare(b.gatewayId));
  return { eligible, excluded };
}

export interface CodexSpendThresholdInput {
  plusMonthlyUSD: number;
  extraCreditsPerMonth: number;
  usdPer100Credits: number;
  pro100MonthlyUSD: number;
  pro200MonthlyUSD: number;
  cnyPerUsd: number;
}

export interface CodexSpendThresholdResult {
  valid: boolean;
  plusPlusCreditsUSD: number;
  plusPlusCreditsCNY: number;
  pro100CNY: number;
  pro200CNY: number;
  equalSpendCreditsForPro100: number | null;
  equalSpendCreditsForPro200: number | null;
}

export function evaluateCodexUpgrade(input: CodexSpendThresholdInput): CodexSpendThresholdResult {
  const valid =
    Number.isFinite(input.plusMonthlyUSD) &&
    input.plusMonthlyUSD >= 0 &&
    Number.isFinite(input.extraCreditsPerMonth) &&
    input.extraCreditsPerMonth >= 0 &&
    Number.isFinite(input.usdPer100Credits) &&
    input.usdPer100Credits > 0;

  const pro100CNY = Math.round((input.pro100MonthlyUSD * input.cnyPerUsd + Number.EPSILON) * 100) / 100;
  const pro200CNY = Math.round((input.pro200MonthlyUSD * input.cnyPerUsd + Number.EPSILON) * 100) / 100;

  if (!valid) {
    return {
      valid: false,
      plusPlusCreditsUSD: Math.max(0, Number.isFinite(input.plusMonthlyUSD) ? input.plusMonthlyUSD : 0),
      plusPlusCreditsCNY: 0,
      pro100CNY,
      pro200CNY,
      equalSpendCreditsForPro100: null,
      equalSpendCreditsForPro200: null,
    };
  }

  const extraUSD = (input.extraCreditsPerMonth / 100) * input.usdPer100Credits;
  const plusPlusCreditsUSD = Math.round((input.plusMonthlyUSD + extraUSD + Number.EPSILON) * 100) / 100;
  const plusPlusCreditsCNY = Math.round((plusPlusCreditsUSD * input.cnyPerUsd + Number.EPSILON) * 100) / 100;

  const diff100 = Math.max(0, input.pro100MonthlyUSD - input.plusMonthlyUSD);
  const diff200 = Math.max(0, input.pro200MonthlyUSD - input.plusMonthlyUSD);

  return {
    valid: true,
    plusPlusCreditsUSD,
    plusPlusCreditsCNY,
    pro100CNY,
    pro200CNY,
    equalSpendCreditsForPro100: Math.ceil((diff100 / input.usdPer100Credits) * 100),
    equalSpendCreditsForPro200: Math.ceil((diff200 / input.usdPer100Credits) * 100),
  };
}
