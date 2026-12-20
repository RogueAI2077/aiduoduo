import type { Metadata } from 'next';
import { NetworkToolsClient } from '@/components/NetworkToolsClient';

export const metadata: Metadata = {
  title: '网络与 AI 平台服务状态诊断',
};

export default function IpToolsPage() {
  return <NetworkToolsClient />;
}
