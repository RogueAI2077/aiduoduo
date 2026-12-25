'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import type { ExchangeRateTable, OfficialSubscriptionRecord } from '@aiduoduo/price-schema';
import { convertMinorToTargetMajor, formatMoney } from '@aiduoduo/subscription-math';
import type { CommunityGuide } from '@/lib/guides-data';
import { formatFxSourceLabel } from '@/lib/format-fx';

interface Props {
  fx: ExchangeRateTable;
  officialSubscriptions: OfficialSubscriptionRecord[];
  officialApiCount: number;
  guides: CommunityGuide[];
}

export function HomeClient({ fx, officialSubscriptions, officialApiCount, guides }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<'official' | 'gateways' | 'channels'>('official');
  const [query, setQuery] = useState('');

  const findOfficial = (id: string) => officialSubscriptions.find((r) => r.id === id);
  const gptPlus = findOfficial('openai-chatgpt-plus-us-web');
  const claudePro = findOfficial('anthropic-claude-pro-us-web');
  const geminiPro = findOfficial('google-ai-pro-us-web');
  const grokPlus = findOfficial('xai-x-plus-us-web');

  const toCny = (rec?: OfficialSubscriptionRecord) => {
    if (!rec || rec.monthlyMinor == null) return '暂未核验';
    const cny = convertMinorToTargetMajor(rec.monthlyMinor, rec.currency, 'CNY', fx);
    return cny != null ? `¥${Math.round(cny)}` : '暂未核验';
  };

  const brandTarget = (brandKey: string, textQuery: string) => {
    if (mode === 'official') return `/official-prices?brand=${brandKey}`;
    if (mode === 'gateways') return `/api-gateways?q=${encodeURIComponent(textQuery)}`;
    return `/channels?brand=${brandKey}`;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const target =
      mode === 'official' ? '/official-prices' : mode === 'gateways' ? '/api-gateways' : '/channels';
    const trimmed = query.trim();
    router.push(trimmed ? `${target}?q=${encodeURIComponent(trimmed)}` : target);
  };

  return (
    <main className="site-width hub-main">
      <section className="home-hero" aria-labelledby="home-heading">
        <div>
          <span className="hero-eyebrow">官方定价基准 · 商家收录框架 · API 成本估算与本地检测</span>
          <h1 id="home-heading">
            AI 会员与 API
            <br />
            <em>怎么买更划算？</em>
          </h1>
          <p className="hero-desc">
            以 2026-12 公开核验的多地区官方订阅（当前覆盖 6 个国家/地区）与 {officialApiCount} 个官方 API 费率为基准，提供无人工置顶的第三方商家比价演示框架、固定工作负载 API 成本估算与本机运行的接口协议检测器。
          </p>
        </div>

        <div>
          <div className="search-modes" role="group" aria-label="搜索范围">
            <button
              type="button"
              aria-pressed={mode === 'official'}
              onClick={() => setMode('official')}
            >
              官方价格
            </button>
            <button
              type="button"
              aria-pressed={mode === 'gateways'}
              onClick={() => setMode('gateways')}
            >
              API 估算
            </button>
            <button
              type="button"
              aria-pressed={mode === 'channels'}
              onClick={() => setMode('channels')}
            >
              报价演示
            </button>
          </div>

          <form className="hero-search" onSubmit={handleSubmit}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'official'
                  ? '搜 Claude Pro、墨西哥、日本、Google AI Pro…'
                  : mode === 'gateways'
                    ? '搜 GPT-6.2 Sol、Claude Sonnet 5.5、DeepSeek V4…'
                    : '搜 ChatGPT Plus、Claude Pro、Gemini Pro、Grok…'
              }
              aria-label="搜索套餐或 API"
            />
            <button type="submit">查价格 →</button>
          </form>

          <div className="brand-chips">
            <Link href={brandTarget('chatgpt', 'GPT-6.2')}>
              <span className="vendor-dot" style={{ background: '#e8e4f9', color: '#4d3ca6' }}>OA</span>
              OpenAI / ChatGPT
            </Link>
            <Link href={brandTarget('claude', 'Claude')}>
              <span className="vendor-dot" style={{ background: '#f5dfd0', color: '#844f32' }}>CL</span>
              Anthropic / Claude
            </Link>
            <Link href={brandTarget('gemini', 'Gemini')}>
              <span className="vendor-dot" style={{ background: '#e2effc', color: '#1d5da1' }}>GG</span>
              Google / Gemini
            </Link>
            <Link href={brandTarget('grok', 'Grok')}>
              <span className="vendor-dot" style={{ background: '#eaecf2', color: '#272c3a' }}>xA</span>
              xAI / Grok
            </Link>
            <Link href="/apply" style={{ color: 'var(--primary-dark)', fontWeight: 600 }}>
              + 收录规范与模板
            </Link>
          </div>
        </div>
      </section>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 11.5, color: 'var(--muted)' }}>
        <span>编辑示例卡片（仅作常见订阅基准展示，非商业推荐位）</span>
        <span>参考汇率：{formatFxSourceLabel(fx)}（1 USD ≈ ¥{fx.ratesPerUSD.CNY}）</span>
      </div>

      {/* Authentic aiduoduo.cc 3-column featured grid using neutral typographic vendor badges (zero third-party logo trademark risk) */}
      <section className="feature-grid" aria-label="常见 AI 官方订阅基准示例">
        <Link href="/official-prices?brand=chatgpt" className="feature-card" data-brand="chatgpt">
          <span className="feature-head">
            <span>OpenAI · 官方美区基准</span>
            <span>→</span>
          </span>
          <div className="vendor-emblem" style={{ background: 'rgba(119, 97, 212, 0.14)', color: '#4c3ca0' }}>
            OA
          </div>
          <h2>ChatGPT Plus</h2>
          <p className="feature-sub">
            {gptPlus?.monthlyMinor != null
              ? `官网美区 ${formatMoney(gptPlus.monthlyMinor, 'USD')} / 月（不含税 · 同步核验 Pro 100/200/500）`
              : '进入官方价格表查看核验记录'}
          </p>
          <div className="feature-foot">
            <div>
              <span className="price-strong">{toCny(gptPlus)}</span>
              <span className="price-unit">/ 月折算</span>
            </div>
            <span className="feature-cta">查看官价基准 →</span>
          </div>
        </Link>

        <Link href="/compare/claude-pro" className="feature-card" data-brand="claude">
          <span className="feature-head">
            <span>Anthropic · 年付回本测算</span>
            <span>→</span>
          </span>
          <div className="vendor-emblem" style={{ background: 'rgba(146, 101, 73, 0.16)', color: '#7b4f35' }}>
            CL
          </div>
          <h2>Claude Pro</h2>
          <p className="feature-sub">
            {claudePro?.monthlyMinor != null
              ? `官网美区 ${formatMoney(claudePro.monthlyMinor, 'USD')} / 月 · 官网年付第 10 月回本 · 含墨西哥区倒挂案例`
              : '进入测算器查看官方基准'}
          </p>
          <div className="feature-foot">
            <div>
              <span className="price-strong">{toCny(claudePro)}</span>
              <span className="price-unit">/ 月折算</span>
            </div>
            <span className="feature-cta">年付回本测算 →</span>
          </div>
        </Link>

        <div className="side-stack">
          <Link href="/compare/gemini" className="side-card">
            <div className="vendor-emblem-sm" style={{ background: '#e5f0fd', color: '#1e5ba8' }}>
              GG
            </div>
            <div>
              <h3>Google AI Pro</h3>
              <div className="side-price">
                {toCny(geminiPro)}
                <span className="side-meta">/ 月 · 含 5 TB 与官方家庭组</span>
              </div>
            </div>
            <span className="side-arrow">测算 →</span>
          </Link>

          <Link href="/official-prices?brand=grok" className="side-card">
            <div className="vendor-emblem-sm" style={{ background: '#eceef4', color: '#242938' }}>
              xA
            </div>
            <div>
              <h3>The X Subscription (Grok)</h3>
              <div className="side-price">
                {toCny(grokPlus)}
                <span className="side-meta">/ 月起（Plus / Premium / Super / Ultra）</span>
              </div>
            </div>
            <span className="side-arrow">查看 →</span>
          </Link>

          <div className="quick-tools">
            <Link href="/api-gateways/inspector">
              <span>API 协议与延迟检测</span>
              <span>→</span>
            </Link>
            <Link href="/ip">
              <span>网络状态诊断</span>
              <span>→</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Verified Anomaly Spotlight */}
      <section className="spotlight-card" aria-label="已核验价格倒挂案例">
        <div>
          <span className="spotlight-badge">2026-12-20 实测核验 · 真实年付倒挂案例</span>
          <h2>同一款 Claude Pro：墨西哥区 App Store 年付反而比连付 12 个月贵 MX$211</h2>
          <p>
            墨西哥区 Apple App Store 标价为月付 <strong>MX$399</strong>（连付 12 个月总计{' '}
            <strong>MX$4,788</strong>），而同页年付标价为 <strong>MX$4,999</strong>
            ——一次性锁死一年反而多花 <strong>MX$211</strong>
            。所有官方基准均附可核验原站链接，推测价与周期未确认档位不进入比价排名。
          </p>
        </div>
        <div className="spotlight-actions">
          <Link href="/compare/claude-pro?preset=mx-ios" className="btn btn-primary">
            立即打开墨西哥倒挂测算 →
          </Link>
          <a
            href="https://apps.apple.com/mx/app/claude-by-anthropic/id6473753684"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
          >
            核验 Apple 官方页面 ↗
          </a>
        </div>
      </section>

      {/* Core Modules Strip (exact 4 modules matching 4 cards) */}
      <section className="section-block" aria-labelledby="modules-heading">
        <div className="section-head">
          <div>
            <h2 id="modules-heading">四大核心模块 · 零数据库本地运行</h2>
            <p>
              核验官方定价基准 + 公开透明比价排序演示 + 固定工作负载 API 成本估算 + 本机 MIT 接口协议检测 CLI
            </p>
          </div>
          <Link href="/apply" className="btn btn-secondary">
            查看收录规范与模板 →
          </Link>
        </div>

        <div className="grid-4">
          <Link href="/official-prices" className="guide-card">
            <span className="badge badge-purple" style={{ width: 'fit-content' }}>
              公开核验基准
            </span>
            <h3>多地区官方订阅价</h3>
            <p>覆盖 OpenAI、Anthropic、Google、xAI 共 6 个国家/地区官网与可核验 App Store 原币标价、含税口径与官方原页链接。</p>
            <span className="guide-meta">
              <span>{officialSubscriptions.length} 条可核验记录</span>
              <span>进入 →</span>
            </span>
          </Link>

          <Link href="/channels" className="guide-card">
            <span className="badge badge-ok" style={{ width: 'fit-content' }}>
              公开透明排序
            </span>
            <h3>第三方商家比价与收录框架</h3>
            <p>展示有货优先、无人工置顶的确定性排序、同周期官方基准对照与商家自主申请模板（内置 .example 演示样本）。</p>
            <span className="guide-meta">
              <span>查看演示与收录规范</span>
              <span>进入 →</span>
            </span>
          </Link>

          <Link href="/official-api" className="guide-card">
            <span className="badge badge-purple" style={{ width: 'fit-content' }}>
              固定工作负载法
            </span>
            <h3>官方 API 与网关成本估算</h3>
            <p>指定统一短请求 Token 规模与缓存读取比例，按同模型、同协议估算官方直连与演示网关成本。</p>
            <span className="guide-meta">
              <span>{officialApiCount} 个官方模型基准</span>
              <span>进入 →</span>
            </span>
          </Link>

          <Link href="/api-gateways/inspector" className="guide-card">
            <span className="badge badge-ok" style={{ width: 'fit-content' }}>
              MIT 本地 CLI
            </span>
            <h3>API 协议与性能检测器</h3>
            <p>本机运行 CLI，临时 Key 仅直连你指定的目标接口，社区版不代理不保存密钥；网页离线渲染脱敏报告。</p>
            <span className="guide-meta">
              <span>@aiduoduo/api-inspector</span>
              <span>进入 →</span>
            </span>
          </Link>
        </div>
      </section>

      <section className="section-block" aria-labelledby="guides-heading">
        <div className="section-head">
          <div>
            <h2 id="guides-heading">原创选型与避坑指南</h2>
            <p>全部原创正文直接完整阅读，无需登录即可本地浏览。</p>
          </div>
          <Link href="/guides" className="btn btn-secondary">
            查看全部指南 →
          </Link>
        </div>
        <div className="grid-2">
          {guides.map((guide) => (
            <Link key={guide.slug} href={`/guides/${guide.slug}`} className="guide-card">
              <span className="badge badge-muted" style={{ width: 'fit-content' }}>
                {guide.category} · 约 {guide.readMinutes} 分钟
              </span>
              <h3>{guide.title}</h3>
              <p>{guide.summary}</p>
              <span className="guide-meta">
                <span>更新于 {guide.updatedAt}</span>
                <span>阅读全文 →</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
