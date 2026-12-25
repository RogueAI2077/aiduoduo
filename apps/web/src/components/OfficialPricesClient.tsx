'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  isComparableOfficialRecord,
  type ExchangeRateTable,
  type OfficialSubscriptionRecord,
} from '@aiduoduo/price-schema';
import {
  convertMinorToTargetMajor,
  evaluateAnnualDecision,
  formatMoney,
} from '@aiduoduo/subscription-math';
import { formatFxSourceLabel } from '@/lib/format-fx';

interface Props {
  records: OfficialSubscriptionRecord[];
  fx: ExchangeRateTable;
  verifiedAt: string;
  initialBrand?: string;
  initialQuery?: string;
}

const CHANNEL_LABEL: Record<string, string> = {
  web_direct: '官网直购',
  app_store: 'Apple App Store',
  google_play: 'Google Play',
};

export function OfficialPricesClient({
  records,
  fx,
  verifiedAt,
  initialBrand = 'all',
  initialQuery = '',
}: Props) {
  const [brand, setBrand] = useState<string>(
    ['chatgpt', 'claude', 'gemini', 'grok'].includes(initialBrand) ? initialBrand : 'all',
  );
  const [channel, setChannel] = useState<string>('all');
  const [displayCurrency, setDisplayCurrency] = useState<'CNY' | 'USD'>('CNY');
  const [query, setQuery] = useState(initialQuery);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records
      .filter((r) => {
        if (!isComparableOfficialRecord(r)) return false;
        if (brand !== 'all' && r.brandKey !== brand) return false;
        if (channel !== 'all' && r.channel !== channel) return false;
        if (q) {
          const hay = `${r.vendor} ${r.product} ${r.region} ${r.regionLabel} ${r.currency} ${r.notes || ''}`.toLowerCase();
          if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aVal =
          a.monthlyMinor != null
            ? convertMinorToTargetMajor(a.monthlyMinor, a.currency, 'USD', fx) ?? Infinity
            : Infinity;
        const bVal =
          b.monthlyMinor != null
            ? convertMinorToTargetMajor(b.monthlyMinor, b.currency, 'USD', fx) ?? Infinity
            : Infinity;
        return aVal - bVal || a.id.localeCompare(b.id);
      });
  }, [records, brand, channel, query, fx]);

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>多地区官方 AI 订阅价格对照（公开核验基准）</h1>
          <p>
            当前覆盖 6 个国家或地区，仅纳入金额与计费周期均获直接核验的记录（价格核验：{verifiedAt}；参考汇率：
            <a
              href={fx.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: 'var(--primary-dark)', textDecoration: 'underline' }}
            >
              {formatFxSourceLabel(fx)} ↗
            </a>
            ）。未获充分周期证据的商店同名档位暂不纳入最低价比较。
          </p>
        </div>
        <div className="pill-row">
          <Link href="/compare/claude-pro?preset=mx-ios" className="btn btn-primary">
            打开年付倒挂测算器 →
          </Link>
        </div>
      </div>

      <div className="filter-bar">
        <div className="pill-row">
          {(['all', 'chatgpt', 'claude', 'gemini', 'grok'] as const).map((key) => (
            <button
              key={key}
              type="button"
              className="filter-pill"
              aria-pressed={brand === key}
              onClick={() => setBrand(key)}
            >
              {key === 'all' ? '全部厂商' : key.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="pill-row" style={{ flex: '1 1 320px', justifyContent: 'flex-end' }}>
          <input
            className="input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜地区、套餐或币种（如 墨西哥 / JP / Ultra）…"
            aria-label="筛选官方价格"
            style={{ minWidth: 220 }}
          />
          <select
            className="select"
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            aria-label="购买渠道"
          >
            <option value="all">全部官方渠道</option>
            <option value="web_direct">官网直购</option>
            <option value="app_store">Apple App Store</option>
          </select>
          <select
            className="select"
            value={displayCurrency}
            onChange={(e) => setDisplayCurrency(e.target.value as 'CNY' | 'USD')}
            aria-label="折算币种"
          >
            <option value="CNY">折算为人民币 (CNY)</option>
            <option value="USD">折算为美元 (USD)</option>
          </select>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>厂商 / 套餐与适用条件</th>
              <th>地区与渠道</th>
              <th>原币月付</th>
              <th>原币年付与回本评估</th>
              <th>月付折算 ({displayCurrency})</th>
              <th>税费口径</th>
              <th>官方来源</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => {
              const converted =
                r.monthlyMinor != null
                  ? convertMinorToTargetMajor(r.monthlyMinor, r.currency, displayCurrency, fx)
                  : null;
              const annualEval =
                r.annualStatus === 'available' && r.monthlyMinor != null && r.annualMinor != null
                  ? evaluateAnnualDecision({
                      monthlyMinor: r.monthlyMinor,
                      annualMinor: r.annualMinor,
                      currency: r.currency,
                      plannedMonths: 12,
                    })
                  : null;
              return (
                <tr key={r.id}>
                  <td style={{ maxWidth: 280 }}>
                    <strong>{r.product}</strong>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      {r.vendor} · 核验 {r.verifiedAt}
                      {r.storageLabel ? ` · ${r.storageLabel}` : ''}
                    </div>
                    {r.notes && (
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>{r.notes}</div>
                    )}
                  </td>
                  <td>
                    <div>
                      {r.regionLabel} ({r.region})
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      {CHANNEL_LABEL[r.channel] || r.channel}
                    </div>
                  </td>
                  <td className="num">
                    {r.monthlyMinor != null ? formatMoney(r.monthlyMinor, r.currency) : '—'}
                  </td>
                  <td>
                    {r.annualStatus === 'available' && r.annualMinor != null ? (
                      <div>
                        <span className="num">{formatMoney(r.annualMinor, r.currency)}</span>
                        {annualEval?.annualInversion ? (
                          <div style={{ marginTop: 3 }}>
                            <span className="badge badge-warn">
                              年付倒挂：多花{' '}
                              {formatMoney(Math.abs(annualEval.fullYearDeltaMinor), r.currency)}
                            </span>
                          </div>
                        ) : annualEval && annualEval.fullYearDeltaMinor > 0 ? (
                          <div style={{ fontSize: 11, color: 'var(--ok-ink)', marginTop: 2 }}>
                            满 12 月省 {formatMoney(annualEval.fullYearDeltaMinor, r.currency)}（第{' '}
                            {annualEval.breakEvenMonths} 月回本）
                          </div>
                        ) : null}
                      </div>
                    ) : r.annualStatus === 'not_offered' ? (
                      <span className="badge badge-muted">官方仅提供月付</span>
                    ) : (
                      <span className="badge badge-muted">年价暂未核验</span>
                    )}
                  </td>
                  <td>
                    <span className="price-purple">
                      {converted != null
                        ? displayCurrency === 'CNY'
                          ? `¥${converted.toFixed(1)}`
                          : `$${converted.toFixed(2)}`
                        : '—'}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${r.taxIncluded ? 'badge-ok' : 'badge-muted'}`}>
                      {r.taxIncluded ? '含当地税费' : '标价不含税'}
                    </span>
                  </td>
                  <td>
                    <a
                      href={r.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary"
                      style={{ minHeight: 30, padding: '4px 10px', fontSize: 11.5 }}
                    >
                      官方原页 ↗
                    </a>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                  当前筛选条件下暂无已核验的官方价格记录。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
