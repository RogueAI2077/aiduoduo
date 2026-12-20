'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const NAV_ITEMS = [
  { href: '/home', label: '首页', match: (p: string) => p === '/' || p === '/home' },
  { href: '/channels', label: 'AI 订阅', match: (p: string) => p.startsWith('/channels') },
  { href: '/official-prices', label: '官方价格', match: (p: string) => p.startsWith('/official-prices') },
  { href: '/official-api', label: '官方 API', match: (p: string) => p.startsWith('/official-api') },
  { href: '/api-gateways', label: 'API 网关', match: (p: string) => p.startsWith('/api-gateways') },
  { href: '/compare/claude-pro', label: '订阅测算', match: (p: string) => p.startsWith('/compare') },
  { href: '/guides', label: 'AI 指南', match: (p: string) => p.startsWith('/guides') },
];

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <>
      <div className="notice-strip" role="note">
        <span className="notice-pill">社区版</span>
        <span>
          官方订阅与官方 API 为 2026-12-20 公开核验数据（参考汇率 IMF 2026-12-18）；第三方商家与网关采用本地{' '}
          <code>.example</code> 演示样本，排序与收录承诺仅适用于本开源社区版。
        </span>
      </div>

      <header className="site-header">
        <div className="site-width header-inner">
          <Link href="/home" className="site-brand" aria-label="AI多多网社区版首页">
            <img src="/approved/brand/aiduoduo.svg" width={34} height={34} alt="AI多多网 Logo" />
            <span className="brand-text">
              <span className="brand-name">{'AI\u2009多多网'}</span>
              <span className="brand-tag">AI 订阅与 API 比价社区版</span>
            </span>
          </Link>

          <nav className="main-nav" aria-label="主导航">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link"
                data-active={item.match(pathname) ? 'true' : 'false'}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="header-actions">
            <Link href="/ip" className="lang-btn">
              网络诊断
            </Link>
            <Link href="/apply" className="header-cta">
              收录模板
            </Link>
          </div>
        </div>
      </header>

      <div id="main-content">{children}</div>

      <footer className="site-width site-footer">
        <div>
          <strong className="brand-name" style={{ fontSize: 14 }}>
            {'AI\u2009多多网社区版 · AIduoduo Community Edition'}
          </strong>
          <p style={{ marginTop: 4 }}>
            独立第三方价格比较与开发者工具 · 非交易型平台，不卖货不担保 · 本项目与 OpenAI、Anthropic、Google、xAI、DeepSeek 无隶属或官方合作关系，相关名称仅作事实性标识。
          </p>
        </div>
        <nav className="footer-links" aria-label="底部导航">
          <Link href="/official-prices">多地区官价</Link>
          <Link href="/official-api">官方 API</Link>
          <Link href="/api-gateways/inspector">API 协议检测</Link>
          <Link href="/compare/claude-pro">Claude 年付测算</Link>
          <Link href="/compare/codex">Codex 临界测算</Link>
          <Link href="/compare/gemini">Gemini 套餐测算</Link>
          <Link href="/ip">网络诊断</Link>
          <Link href="/apply">收录规范与模板</Link>
        </nav>
      </footer>
    </>
  );
}
