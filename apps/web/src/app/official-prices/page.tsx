import type { Metadata } from 'next';
import { OfficialPricesClient } from '@/components/OfficialPricesClient';
import { firstQueryParam, loadCommunityDataset } from '@/lib/community-data';

export const metadata: Metadata = {
  title: '多地区官方 AI 订阅价格对照',
};

export default async function OfficialPricesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const data = loadCommunityDataset();
  return (
    <OfficialPricesClient
      records={data.officialSubscriptions}
      fx={data.fx}
      verifiedAt={data.officialVerifiedAt}
      initialBrand={firstQueryParam(sp.brand)}
      initialQuery={firstQueryParam(sp.q)}
    />
  );
}
