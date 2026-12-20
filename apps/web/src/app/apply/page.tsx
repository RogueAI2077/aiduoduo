import type { Metadata } from 'next';
import { ApplyClient } from '@/components/ApplyClient';
import { firstQueryParam } from '@/lib/community-data';

export const metadata: Metadata = {
  title: '商家与 API 网关收录规范及本地模板',
};

export default async function ApplyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  return <ApplyClient initialType={firstQueryParam(sp.type)} />;
}
