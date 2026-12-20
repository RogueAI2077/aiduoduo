import type { Metadata } from 'next';
import { DetectorClient } from '@/components/DetectorClient';
import { loadCommunityDataset } from '@/lib/community-data';

export const metadata: Metadata = {
  title: 'AI API 协议兼容性与性能检测器',
};

export default function DetectorPage() {
  const data = loadCommunityDataset();
  return <DetectorClient sampleReport={data.sampleReport} />;
}
