import type { Metadata } from 'next';
import { ApiTransitClient } from '@/components/ApiTransitClient';
import { firstQueryParam, loadCommunityDataset } from '@/lib/community-data';

export const metadata: Metadata = {
  title: 'API 网关与第三方服务商成本估算对照',
};

export default async function ApiGatewaysPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const data = loadCommunityDataset();
  return (
    <ApiTransitClient
      models={data.officialApis}
      gateways={data.demoGateways}
      fx={data.fx}
      initialQuery={firstQueryParam(sp.q)}
    />
  );
}
