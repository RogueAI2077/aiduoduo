import type { Metadata } from 'next';
import { ChannelsClient } from '@/components/ChannelsClient';
import { firstQueryParam, loadCommunityDataset } from '@/lib/community-data';

export const metadata: Metadata = {
  title: '第三方 AI 订阅渠道比价与商家目录（演示）',
};

export default async function ChannelsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const data = loadCommunityDataset();
  return (
    <ChannelsClient
      merchants={data.demoMerchants}
      offers={data.demoOffers}
      officialSubscriptions={data.officialSubscriptions}
      fx={data.fx}
      initialBrand={firstQueryParam(sp.brand)}
      initialQuery={firstQueryParam(sp.q)}
    />
  );
}
