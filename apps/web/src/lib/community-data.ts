import {
  isComparableOfficialRecord,
  sortMerchantsDeterministically,
  type ApiGatewayProfile,
  type DemoMerchant,
  type DemoOffer,
  type ExchangeRateTable,
  type InspectorReport,
  type OfficialApiModel,
  type OfficialSubscriptionRecord,
} from '@aiduoduo/price-schema';

import fxJson from '../../../../data/official/exchange-rates.json';
import subsJson from '../../../../data/official/subscriptions.json';
import apisJson from '../../../../data/official/api-prices.json';
import merchantsJson from '../../../../data/demo/merchants.json';
import offersJson from '../../../../data/demo/offers.json';
import gatewaysJson from '../../../../data/demo/api-gateways.json';
import sampleReportJson from '../../../../data/demo/inspector-sample-report.json';

export interface CommunityDataset {
  fx: ExchangeRateTable;
  officialSubscriptions: OfficialSubscriptionRecord[];
  officialVerifiedAt: string;
  officialApis: OfficialApiModel[];
  officialApisVerifiedAt: string;
  demoMerchants: DemoMerchant[];
  demoOffers: DemoOffer[];
  demoGateways: ApiGatewayProfile[];
  sampleReport: InspectorReport;
}

const comparableSubscriptions = (subsJson.records as OfficialSubscriptionRecord[]).filter(
  isComparableOfficialRecord,
);

const dataset: CommunityDataset = {
  fx: fxJson as ExchangeRateTable,
  officialSubscriptions: comparableSubscriptions,
  officialVerifiedAt: subsJson.verifiedAt,
  officialApis: apisJson.models as OfficialApiModel[],
  officialApisVerifiedAt: apisJson.verifiedAt,
  demoMerchants: sortMerchantsDeterministically(merchantsJson.merchants as DemoMerchant[]),
  demoOffers: offersJson.offers as DemoOffer[],
  demoGateways: gatewaysJson.gateways as ApiGatewayProfile[],
  sampleReport: sampleReportJson as InspectorReport,
};

export function loadCommunityDataset(): CommunityDataset {
  return dataset;
}

export function firstQueryParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : '';
  return typeof value === 'string' ? value : '';
}
