'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  sortMerchantsDeterministically,
  sortOffersTransparently,
  type BrandKey,
  type DemoMerchant,
  type DemoOffer,
  type ExchangeRateTable,
  type OfficialSubscriptionRecord,
} from '@aiduoduo/price-schema';
import { convertMinorToTargetMajor, formatMoney } from '@aiduoduo/subscription-math';

interface Props {
  merchants: DemoMerchant[];
  offers: DemoOffer[];
  officialSubscriptions: OfficialSubscriptionRecord[];
  fx: ExchangeRateTable;
  initialBrand?: string;
  initialQuery?: string;
}

const BRANDS: { key: 'all' | BrandKey; label: string }[] = [
  { key: 'all', label: '全部品牌' },
  { key: 'chatgpt', label: 'ChatGPT' },
  { key: 'claude', label: 'Claude' },
  { key: 'gemini', label: 'Gemini' },
  { key: 'grok', label: 'Grok' },
];

export function ChannelsClient({
  merchants,
  offers,
  officialSubscriptions,
  fx,
  initialBrand = 'all',
  initialQuery = '',
}: Props) {
  const [tab, setTab] = useState<'offers' | 'merchants'>('offers');
  const [brand, setBrand] = useState<string>(
    ['chatgpt', 'claude', 'gemini', 'grok'].includes(initialBrand) ? initialBrand : 'all',
  );
  const [query, setQuery] = useState(initialQuery);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [aftersalesOnly, setAftersalesOnly] = useState(false);
  const [sort, setSort] = useState<'price-asc' | 'price-desc' | 'recent'>('price-asc');

  const merchantMap = useMemo(() => new Map(merchants.map((m) => [m.id, m])), [merchants]);

  // Exact official monthly AND annual CNY benchmarks (never extrapolate annual as monthly * 10!)
  const officialBenchmarks = useMemo(() => {
    const map = new Map<string, { monthlyCny: number | null; annualCny: number | null }>();
    for (const r of officialSubscriptions) {
      if (r.region === 'US' && r.channel === 'web_direct') {
        const monthlyCny =
          r.monthlyMinor != null
            ? convertMinorToTargetMajor(r.monthlyMinor, r.currency, 'CNY', fx)
            : null;
        const annualCny =
          r.annualStatus === 'available' && r.annualMinor != null
            ? convertMinorToTargetMajor(r.annualMinor, r.currency, 'CNY', fx)
            : null;
        map.set(r.planSlug, {
          monthlyCny: monthlyCny != null ? Math.round(monthlyCny) : null,
          annualCny: annualCny != null ? Math.round(annualCny) : null,
        });
      }
    }
    return map;
  }, [officialSubscriptions, fx]);

  const filteredOffers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = offers.filter((o) => {
      if (brand !== 'all' && o.brandKey !== brand) return false;
      if (inStockOnly && o.stockStatus !== 'in_stock') return false;
      if (aftersalesOnly && !o.merchantStatedAftersales) return false;
      if (q) {
        const m = merchantMap.get(o.merchantId);
        const hay = `${o.productName} ${o.planSlug} ${m?.name || ''} ${o.aftersalesNote}`.toLowerCase();
        if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    return sortOffersTransparently(list, sort);
  }, [offers, brand, inStockOnly, aftersalesOnly, query, sort, merchantMap]);

  const filteredMerchants = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchingMerchantIds = new Set(filteredOffers.map((o) => o.merchantId));
    const hasOfferFilter = brand !== 'all' || inStockOnly || aftersalesOnly;
    const list = merchants.filter((m) => {
      if (hasOfferFilter && !matchingMerchantIds.has(m.id)) return false;
      if (q) {
        const hay = `${m.name} ${m.websiteUrl} ${m.aftersalesSummary}`.toLowerCase();
        if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
      }
      return true;
    });
    return sortMerchantsDeterministically(list);
  }, [merchants, filteredOffers, brand, inStockOnly, aftersalesOnly, query]);

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>第三方 AI 订阅渠道比价与商家目录（社区版演示）</h1>
          <p>
            本社区版默认按照库存状态（有货优先）及可比较单价确定性排序，同价按固定 ID 排序；商业合作、赞助及申请顺序均不参与自然报价排序。不同周期与多席位起购总价分别披露。
          </p>
        </div>
        <div className="pill-row">
          <Link href="/apply" className="btn btn-primary">
            打开商家收录模板 →
          </Link>
          <Link href="/official-prices" className="btn btn-secondary">
            对照多地区官方定价
          </Link>
        </div>
      </div>

      <div className="callout callout-warn" style={{ marginBottom: 16 }}>
        <strong>社区版演示数据声明：</strong>
        本页展示的 6 家商家与 12 条报价均为本地合成演示样本（全部使用 RFC 2606 保留的{' '}
        <code>.example</code> 域名，不可跳转购买），用于公开演示透明排序、起购总价披露与筛选交互。本社区版为非交易型工具，不卖货、不收款、不提供交易担保。
      </div>

      <div className="filter-bar">
        <div className="pill-row" role="group" aria-label="视图切换">
          <button
            type="button"
            className="filter-pill"
            aria-pressed={tab === 'offers'}
            onClick={() => setTab('offers')}
          >
            演示报价（{filteredOffers.length}）
          </button>
          <button
            type="button"
            className="filter-pill"
            aria-pressed={tab === 'merchants'}
            onClick={() => setTab('merchants')}
          >
            演示商家目录（{filteredMerchants.length}）
          </button>
        </div>

        <div className="pill-row">
          {BRANDS.map((b) => (
            <button
              key={b.key}
              type="button"
              className="filter-pill"
              aria-pressed={brand === b.key}
              onClick={() => setBrand(b.key)}
            >
              {b.label}
            </button>
          ))}
        </div>

        <div className="pill-row" style={{ flex: '1 1 320px', justifyContent: 'flex-end' }}>
          <input
            className="input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索套餐或演示商家…"
            aria-label="筛选报价或商家"
            style={{ minWidth: 180 }}
          />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
            />
            仅看有货
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
            <input
              type="checkbox"
              checked={aftersalesOnly}
              onChange={(e) => setAftersalesOnly(e.target.checked)}
            />
            有商家售后声明
          </label>
          {tab === 'offers' && (
            <select
              className="select"
              value={sort}
              onChange={(e) => setSort(e.target.value as 'price-asc' | 'price-desc' | 'recent')}
              aria-label="排序方式"
            >
              <option value="price-asc">有货优先 · 单价由低到高</option>
              <option value="price-desc">有货优先 · 单价由高到低</option>
              <option value="recent">有货优先 · 最新更新</option>
            </select>
          )}
        </div>
      </div>

      {tab === 'offers' ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>标准套餐</th>
                <th>演示商家</th>
                <th>周期 / 起购条件</th>
                <th>演示单价与起购总价</th>
                <th>同周期官方美区基准</th>
                <th>库存状态</th>
                <th>商家自行声明售后</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredOffers.map((o) => {
                const merchant = merchantMap.get(o.merchantId);
                const bench = officialBenchmarks.get(o.planSlug);
                const benchVal =
                  o.billingCycle === 'annual' ? bench?.annualCny ?? null : bench?.monthlyCny ?? null;
                const minTotalMinor = o.priceMinor * o.minOrder;
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.productName}</strong>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                        {o.disclosureNote}
                      </div>
                    </td>
                    <td>
                      <div>{merchant?.name || o.merchantId}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {merchant?.channelType === 'platform-store' ? '平台型店铺（演示）' : '独立商家网站（演示）'}
                      </div>
                    </td>
                    <td>
                      <span className="badge badge-muted">
                        {o.billingCycle === 'annual' ? '年付' : '月付'} · {o.minOrder} 份起
                      </span>
                    </td>
                    <td>
                      <span className="price-purple">{formatMoney(o.priceMinor, o.currency)}</span>
                      {o.minOrder > 1 && (
                        <div style={{ fontSize: 11, color: 'var(--warn-ink)', marginTop: 2 }}>
                          起购总价 {formatMoney(minTotalMinor, o.currency)}（×{o.minOrder}）
                        </div>
                      )}
                    </td>
                    <td className="num" style={{ color: 'var(--muted)' }}>
                      {benchVal != null
                        ? `约 ¥${benchVal}`
                        : o.billingCycle === 'annual'
                          ? '年价暂未核验'
                          : '见官方价页'}
                    </td>
                    <td>
                      {o.stockStatus === 'in_stock' ? (
                        <span className="badge badge-ok">有货</span>
                      ) : (
                        <span className="badge badge-danger">缺货（不参与最低价）</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 220, fontSize: 11.5, color: 'var(--muted)' }}>
                      {o.aftersalesNote}
                    </td>
                    <td>
                      <span className="badge badge-muted">演示样例 · 不跳转</span>
                    </td>
                  </tr>
                );
              })}
              {filteredOffers.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>
                    当前筛选条件下暂无演示报价，请尝试清除筛选条件。
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid-3">
          {filteredMerchants.map((m) => (
            <div key={m.id} className="card stack-md">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{m.name}</strong>
                <span className="badge badge-purple">按名称字典序</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                <div>类型：{m.channelType === 'platform-store' ? '平台型店铺' : '独立商家网站'}</div>
                <div>示例域名：<code>{m.websiteUrl}</code></div>
                <div>示例运营起始：{m.operatingSince}</div>
              </div>
              <p style={{ fontSize: 12, color: 'var(--ink)' }}>{m.aftersalesSummary}</p>
            </div>
          ))}
          {filteredMerchants.length === 0 && (
            <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--muted)' }}>
              当前筛选条件下暂无匹配演示商家。
            </div>
          )}
        </div>
      )}
    </main>
  );
}
