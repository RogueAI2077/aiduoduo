import type { Metadata } from 'next';
import { OfficialApiClient } from '@/components/OfficialApiClient';
import { loadCommunityDataset } from '@/lib/community-data';

export const metadata: Metadata = {
  title: '官方 API 计价与工作负载核算',
};

export default function OfficialApiPage() {
  const data = loadCommunityDataset();
  return <OfficialApiClient models={data.officialApis} fx={data.fx} verifiedAt={data.officialApisVerifiedAt} />;
}
