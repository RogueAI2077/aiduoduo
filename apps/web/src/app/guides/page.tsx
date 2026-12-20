import type { Metadata } from 'next';
import Link from 'next/link';
import { COMMUNITY_GUIDES } from '@/lib/guides-data';

export const metadata: Metadata = {
  title: 'AI 订阅选型与避坑指南',
};

export default function GuidesPage() {
  return (
    <main className="site-width hub-main">
      <div className="page-header">
        <div>
          <h1>AI 订阅选型、API 核算与安全避坑指南</h1>
          <p>全部原创正文直接完整阅读，无需登录即可本地浏览。</p>
        </div>
      </div>

      <div className="grid-2">
        {COMMUNITY_GUIDES.map((guide) => (
          <Link key={guide.slug} href={`/guides/${guide.slug}`} className="guide-card">
            <span className="badge badge-purple" style={{ width: 'fit-content' }}>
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
    </main>
  );
}
