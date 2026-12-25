'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { ExchangeRateTable, OfficialApiModel } from '@aiduoduo/price-schema';
import { calculateOfficialApiWorkload } from '@aiduoduo/subscription-math';
import { formatFxSourceLabel } from '@/lib/format-fx';

interface Props {
  models: OfficialApiModel[];
  fx: ExchangeRateTable;
  verifiedAt: string;
}

export function OfficialApiClient({ models, fx, verifiedAt }: Props) {
  const [provider, setProvider] = useState<string>('all');
  const [inputM, setInputM] = useState<number>(1);
  const [outputM, setOutputM] = useState<number>(0.2);
  const [cachePercent, setCachePercent] = useState<number>(50);
  const [useBatch, setUseBatch] = useState<boolean>(false);

  const providers = useMemo(() => ['all', ...Array.from(new Set(models.map((m) => m.provider)))], [models]);
  const cnyPerUsd = fx.ratesPerUSD.CNY || 6.7032;

  const rows = useMemo(() => {
    return models
      .filter((m) => provider === 'all' || m.provider === provider)
      .map((model) => ({
        model,
        cost: calculateOfficialApiWorkload(
          model,
          {
            inputTokens: Math.max(0, inputM) * 1_000_000,
            outputTokens: Math.max(0, outputM) * 1_000_000,
            cacheHitRatio: Math.max(0, Math.min(100, cachePercent)) / 100,
            useBatch,
          },
          cnyPerUsd,
        ),
      }))
      .sort((a, b) => a.cost.totalUSD - b.cost.totalUSD || a.model.id.localeCompare(b.model.id));
  }, [models, provider, inputM, outputM, cachePercent, useBatch, cnyPerUsd]);

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>官方模型 API 定价与指定假设下成本估算</h1>
          <p>
            基于 {verifiedAt} 公开核验的 {models.length} 个官方短请求费率表，按统一 Token 规模与缓存读取命中率估算横向成本。长上下文阶梯加价、缓存写入/存储小时费及地区税费请以各厂商官方文档为准。
          </p>
        </div>
        <Link href="/api-gateways" className="btn btn-primary">
          对比演示 API 网关估算 →
        </Link>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="grid-4" style={{ alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="api-in">累计输入总量（百万 Token）</label>
            <input
              id="api-in"
              className="input"
              type="number"
              min={0}
              max={1000}
              step="any"
              value={inputM}
              onChange={(e) => setInputM(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="field">
            <label htmlFor="api-out">累计输出总量（百万 Token）</label>
            <input
              id="api-out"
              className="input"
              type="number"
              min={0}
              max={500}
              step="any"
              value={outputM}
              onChange={(e) => setOutputM(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="field">
            <label htmlFor="api-cache">Prompt Cache 读取命中率：{cachePercent}%</label>
            <input
              id="api-cache"
              type="range"
              min={0}
              max={90}
              step={5}
              value={cachePercent}
              onChange={(e) => setCachePercent(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minHeight: 38 }}>
              <input
                type="checkbox"
                checked={useBatch}
                onChange={(e) => setUseBatch(e.target.checked)}
              />
              按各厂商官方 Batch API 折扣估算
            </label>
          </div>
        </div>
      </div>

      <div className="filter-bar">
        <div className="pill-row">
          {providers.map((p) => (
            <button
              key={p}
              type="button"
              className="filter-pill"
              aria-pressed={provider === p}
              onClick={() => setProvider(p)}
            >
              {p === 'all' ? '全部厂商' : p}
            </button>
          ))}
        </div>
        <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
          参考汇率：{formatFxSourceLabel(fx)}（1 USD ≈ ¥{cnyPerUsd}）· 仅对已核验 Batch 折扣的模型生效
        </span>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>厂商 / 模型与适用条件</th>
              <th>输入 ($/1M)</th>
              <th>缓存读取 ($/1M)</th>
              <th>输出 ($/1M)</th>
              <th>Batch 折扣</th>
              <th>假设负载估算 (USD / CNY)</th>
              <th>官方文档</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ model, cost }) => (
              <tr key={model.id}>
                <td style={{ maxWidth: 300 }}>
                  <strong>{model.model}</strong>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                    {model.provider} · {model.protocol} · 上下文 {model.contextWindow.toLocaleString()}
                  </div>
                  {model.pricingConditions && (
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                      {model.pricingConditions}
                    </div>
                  )}
                  {model.promoEndsAt && (
                    <span className="badge badge-warn" style={{ marginTop: 4 }}>
                      限时价截至 {model.promoEndsAt}
                    </span>
                  )}
                </td>
                <td className="num">${model.inputPerMillionUSD.toFixed(2)}</td>
                <td className="num" style={{ color: 'var(--ok-ink)' }}>
                  ${model.cachedInputPerMillionUSD.toFixed(3)}
                </td>
                <td className="num">${model.outputPerMillionUSD.toFixed(2)}</td>
                <td>
                  {model.batchDiscount != null ? (
                    <span className={`badge ${cost.batchApplied ? 'badge-ok' : 'badge-muted'}`}>
                      -{Math.round(model.batchDiscount * 100)}%{cost.batchApplied ? '（已启用）' : ''}
                    </span>
                  ) : (
                    <span className="badge badge-muted">未核验 Batch</span>
                  )}
                </td>
                <td>
                  <div className="price-purple">¥{cost.totalCNY.toFixed(2)}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)' }}>${cost.totalUSD.toFixed(3)} USD</div>
                </td>
                <td>
                  <a
                    href={model.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-secondary"
                    style={{ minHeight: 30, padding: '4px 10px', fontSize: 11.5 }}
                  >
                    官方文档 ↗
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
