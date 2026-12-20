import type { Metadata, Viewport } from 'next';
import { SiteShell } from '@/components/SiteShell';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'AI多多网社区版 · AI 订阅与 API 价格比较平台',
    template: '%s · AI多多网社区版',
  },
  description:
    '比较 ChatGPT、Claude、Gemini、Grok 多地区官方订阅价快照、官方 API 工作负载估算、第三方商家公开报价演示与本机 API 协议检测。',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/approved/brand/aiduoduo.svg', type: 'image/svg+xml' },
      { url: '/approved/brand/aiduoduo-icon-48.png', type: 'image/png', sizes: '48x48' },
    ],
    apple: [{ url: '/approved/brand/aiduoduo-touch.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#fafbfd',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
