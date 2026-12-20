import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { COMMUNITY_GUIDES, findGuide } from '@/lib/guides-data';

export function generateStaticParams() {
  return COMMUNITY_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = findGuide(slug);
  return { title: guide?.title || '指南' };
}

export default async function GuideDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (!guide) notFound();

  return (
    <main className="site-width hub-main" style={{ maxWidth: 820 }}>
      <div style={{ marginBottom: 16 }}>
        <Link href="/guides" className="btn btn-secondary">
          ← 返回全部指南
        </Link>
      </div>
      <article className="card stack-md">
        <span className="badge badge-purple" style={{ width: 'fit-content' }}>
          {guide.category} · 更新于 {guide.updatedAt}
        </span>
        <h1 style={{ fontSize: 26, lineHeight: 1.35 }}>{guide.title}</h1>
        <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>{guide.summary}</p>
        <hr style={{ border: 0, borderTop: '1px solid var(--line)', width: '100%' }} />
        {guide.sections.map((sec) => (
          <section key={sec.heading} className="stack-md" style={{ gap: 8 }}>
            <h2 style={{ fontSize: 17 }}>{sec.heading}</h2>
            {sec.paragraphs.map((p, idx) => (
              <p key={idx} style={{ fontSize: 13.5, lineHeight: 1.9, color: 'var(--ink)' }}>
                {p}
              </p>
            ))}
          </section>
        ))}
      </article>
    </main>
  );
}
