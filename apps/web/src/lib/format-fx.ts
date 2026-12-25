import type { ExchangeRateTable } from '@aiduoduo/price-schema';

export function formatFxSourceLabel(fx: ExchangeRateTable): string {
  const src = fx.sourceName || '';
  const short =
    src.includes('ECB') || src.includes('European Central Bank')
      ? 'ECB'
      : src.includes('IMF')
        ? 'IMF'
        : '官方参考汇率';
  return `${short} ${fx.asOf}`;
}
