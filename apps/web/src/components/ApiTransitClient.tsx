'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import type {
  ApiGatewayProfile,
  ExchangeRateTable,
  OfficialApiModel,
} from '@aiduoduo/price-schema';
import {
  calculateOfficialApiWorkload,
  compareGatewaysForWorkload,
} from '@aiduoduo/subscription-math';
import { formatFxSourceLabel } from '@/lib/format-fx';

interface Props {
  models: OfficialApiModel[];
  gateways: ApiGatewayProfile[];
  fx: ExchangeRateTable;
  initialQuery?: string;
}

const BENCHMARK_IDS = [
  'openai-gpt-6-2-sol',
  'anthropic-claude-sonnet-5-5',
  'google-gemini-4-neon',
  'deepseek-v4-pro-peak',
];

export function ApiTransitClient({ models, gateways, fx, initialQuery = '' }: Props) {
  const benchmarkModels = useMemo(
    () => models.filter((m) => BENCHMARK_IDS.includes(m.id)),
    [models],
  );
  const initialModel = useMemo(() => {
    const q = initialQuery.trim().toLowerCase();
    if (q) {
      const matched = benchmarkModels.find((m) =>
        `${m.provider} ${m.model} ${m.id}`.toLowerCase().includes(q),
      );
      if (matched) return matched.id;
    }
    return benchmarkModels[0]?.id || models[0]?.id || '';
  }, [benchmarkModels, models, initialQuery]);

  const [modelId, setModelId] = useState<string>(initialModel);
  const [inputM, setInputM] = useState<number>(1);
  const [outputM, setOutputM] = useState<number>(0.2);
  const [cachePercent, setCachePercent] = useState<number>(50);

  const selectedModel = benchmarkModels.find((m) => m.id === modelId) || models[0];
  const cnyPerUsd = fx.ratesPerUSD.CNY || 6.7032;

  const workload = useMemo(
    () => ({
      inputTokens: Math.max(0, inputM) * 1_000_000,
      outputTokens: Math.max(0, outputM) * 1_000_000,
      cacheHitRatio: Math.max(0, Math.min(100, cachePercent)) / 100,
    }),
    [inputM, outputM, cachePercent],
  );

  const officialCost = useMemo(
    () => (selectedModel ? calculateOfficialApiWorkload(selectedModel, workload, cnyPerUsd) : null),
    [selectedModel, workload, cnyPerUsd],
  );

  const comparison = useMemo(
    () =>
      selectedModel
        ? compareGatewaysForWorkload(selectedModel, gateways, workload, cnyPerUsd)
        : { eligible: [], excluded: [] },
    [selectedModel, gateways, workload, cnyPerUsd],
  );

  const gatewayMap = useMemo(() => new Map(gateways.map((g) => [g.id, g])), [gateways]);

  if (!selectedModel || !officialCost) {
    return (
      <main className="site-width hub-main">
        <div className="card">暂无可用基准模型数据。</div>
      </main>
    );
  }

  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>API 网关与第三方服务商成本估算对照（演示）</h1>
          <p>
            仅将<strong>明确声明支持当前模型所需协议（{selectedModel.protocol}）</strong>且披露有效倍率的网关纳入排序，摒弃失真的“整站平均倍率”。未声明对应协议的网关将单列排除原因，不参与第一名竞争。
          </p>
        </div>
        <div className="pill-row">
          <Link href="/api-gateways/inspector" className="btn btn-primary">
            打开本机协议与延迟检测器 →
          </Link>
          <Link href="/apply?type=gateway" className="btn btn-secondary">
            查看网关收录模板
          </Link>
        </div>
      </div>

      <div className="callout callout-warn" style={{ marginBottom: 16 }}>
        <strong>演示样例与估算边界：</strong>
        下表 3 个网关为合成演示档案（使用保留 <code>.example</code>{' '}
        域名）。估算默认假设网关沿用官方缓存读取比例；实际扣费受各网关缓存政策、长上下文阶梯与限流影响。如未来收录关联运营网关，页面将强制显示关联标识且沿用完全一致的计算公式。
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="grid-4" style={{ alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="gw-model">基准模型（4 个跨协议代表模型）</label>
            <select
              id="gw-model"
              className="select"
              value={selectedModel.id}
              onChange={(e) => setModelId(e.target.value)}
            >
              {benchmarkModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.provider} · {m.model} ({m.protocol})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="gw-in">输入总量（百万 Token）</label>
            <input
              id="gw-in"
              className="input"
              type="number"
              min={0}
              step="any"
              value={inputM}
              onChange={(e) => setInputM(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="field">
            <label htmlFor="gw-out">输出总量（百万 Token）</label>
            <input
              id="gw-out"
              className="input"
              type="number"
              min={0}
              step="any"
              value={outputM}
              onChange={(e) => setOutputM(Math.max(0, Number(e.target.value) || 0))}
            />
          </div>
          <div className="field">
            <label htmlFor="gw-cache">缓存读取命中率：{cachePercent}%</label>
            <input
              id="gw-cache"
              type="range"
              min={0}
              max={90}
              step={5}
              value={cachePercent}
              onChange={(e) => setCachePercent(Number(e.target.value))}
            />
          </div>
        </div>
        <div
          style={{
            marginTop: 14,
            paddingTop: 12,
            borderTop: '1px solid var(--line)',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: 12.5,
          }}
        >
          <span>
            <strong>官方短请求基准估算（{selectedModel.model} · 要求协议 {selectedModel.protocol}）：</strong>
            ${officialCost.totalUSD.toFixed(3)} USD ≈{' '}
            <strong style={{ color: 'var(--primary-dark)' }}>¥{officialCost.totalCNY.toFixed(2)} CNY</strong>
          </span>
          <span style={{ color: 'var(--muted)' }}>
            参考汇率：{formatFxSourceLabel(fx)}（1 USD = ¥{cnyPerUsd}）
          </span>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>符合协议条件的演示网关</th>
              <th>上游声明 / 协议 / 关联关系</th>
              <th>充值汇率 × 模型倍率</th>
              <th>假设负载估算总价</th>
              <th>相对官网比值</th>
              <th>限流 / 7 日可用性 / 状态页与退款</th>
            </tr>
          </thead>
          <tbody>
            {comparison.eligible.map((row) => {
              const gw = gatewayMap.get(row.gatewayId);
              return (
                <tr key={row.gatewayId}>
                  <td>
                    <strong>{row.gatewayName}</strong>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      <code>{gw?.websiteUrl}</code>
                    </div>
                  </td>
                  <td>
                    <div className="pill-row" style={{ gap: 5, marginBottom: 4 }}>
                      <span className="badge badge-ok">声明支持 {selectedModel.protocol}</span>
                      <span className={`badge ${row.affiliatedWithAiduoduo ? 'badge-warn' : 'badge-muted'}`}>
                        {row.affiliatedWithAiduoduo ? 'AI多多网关联运营' : '独立第三方（演示）'}
                      </span>
                    </div>
                    <div style={{ fontSize: 12 }}>{row.upstreamLabel}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                      {(gw?.protocols || []).join(' · ')}
                    </div>
                  </td>
                  <td className="num">
                    ¥{row.cnyPerUsdCredit.toFixed(2)}/$ × {row.modelMultiplier.toFixed(2)}x
                  </td>
                  <td>
                    <span className="price-purple">¥{row.gatewayTotalCNY.toFixed(2)}</span>
                    <div style={{ fontSize: 11, color: row.deltaCNY > 0 ? 'var(--muted)' : 'var(--ok-ink)' }}>
                      {row.deltaCNY >= 0 ? `+¥${row.deltaCNY.toFixed(2)}` : `-¥${Math.abs(row.deltaCNY).toFixed(2)}`} vs 官网估算
                    </div>
                  </td>
                  <td className="num">
                    {row.effectiveRatioVsOfficial != null
                      ? `${(row.effectiveRatioVsOfficial * 100).toFixed(1)}%`
                      : '—'}
                  </td>
                  <td style={{ maxWidth: 270 }}>
                    <div className="pill-row" style={{ gap: 5, marginBottom: 4 }}>
                      {row.uptime7d != null && (
                        <span className={`badge ${row.uptime7d >= 99 ? 'badge-ok' : 'badge-warn'}`}>
                          7日 {row.uptime7d}%
                        </span>
                      )}
                      {row.riskLabels.includes('mixed_upstream') && (
                        <span className="badge badge-warn">混合上游</span>
                      )}
                      {row.riskLabels.includes('no_refund_policy') && (
                        <span className="badge badge-danger">余额不可退</span>
                      )}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>限流：{gw?.rateLimitNote}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>退款：{gw?.refundPolicy}</div>
                    <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                      状态页：<code>{gw?.statusUrl}</code>
                    </div>
                  </td>
                </tr>
              );
            })}
            {comparison.eligible.length === 0 && (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--muted)' }}>
                  当前没有声明支持 {selectedModel.protocol} 协议的演示网关。
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {comparison.excluded.length > 0 && (
        <section className="card stack-md" style={{ marginTop: 18 }}>
          <h2 style={{ fontSize: 15 }}>未纳入本次排序的演示网关（{comparison.excluded.length}）</h2>
          <p style={{ fontSize: 12, color: 'var(--muted)' }}>
            为保证同条件横向对比，以下网关因未声明支持当前模型协议或未披露倍率而被排除出本次榜单：
          </p>
          <div className="grid-2">
            {comparison.excluded.map((ex) => (
              <div key={ex.gatewayId} className="callout">
                <strong>{ex.gatewayName}</strong>
                <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>排除原因：{ex.reason}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
