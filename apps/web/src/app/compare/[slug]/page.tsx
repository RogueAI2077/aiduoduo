import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CompareClient } from '@/components/CompareClient';
import { firstQueryParam, loadCommunityDataset } from '@/lib/community-data';

const VALID_SLUGS = ['claude-pro', 'codex', 'gemini'] as const;
type Slug = (typeof VALID_SLUGS)[number];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (slug === 'claude-pro') return { title: 'Claude Pro 月付 vs 年付回本与倒挂测算' };
  if (slug === 'codex') return { title: 'ChatGPT Plus 加购额度 vs Pro 100/200 等支出临界测算' };
  if (slug === 'gemini') return { title: 'Google AI (Gemini) 档位与官方家庭组测算' };
  return { title: '订阅成本测算' };
}

export default async function CompareDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  if (!VALID_SLUGS.includes(slug as Slug)) notFound();
  const sp = await searchParams;
  const data = loadCommunityDataset();
  return (
    <CompareClient
      slug={slug as Slug}
      records={data.officialSubscriptions}
      fx={data.fx}
      initialPreset={firstQueryParam(sp.preset)}
    />
  );
}
