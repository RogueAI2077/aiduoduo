import { HomeClient } from '@/components/HomeClient';
import { loadCommunityDataset } from '@/lib/community-data';
import { COMMUNITY_GUIDES } from '@/lib/guides-data';

export default function IndexPage() {
  const data = loadCommunityDataset();
  return (
    <HomeClient
      fx={data.fx}
      officialSubscriptions={data.officialSubscriptions}
      guides={COMMUNITY_GUIDES}
    />
  );
}
