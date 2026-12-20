const ALLOWLIST = [
  {
    id: 'openai',
    name: 'OpenAI / ChatGPT',
    url: 'https://status.openai.com',
    apiUrl: 'https://status.openai.com/api/v2/status.json',
  },
  {
    id: 'anthropic',
    name: 'Anthropic / Claude',
    url: 'https://status.claude.com',
    apiUrl: 'https://status.claude.com/api/v2/status.json',
  },
  {
    id: 'github',
    name: 'GitHub',
    url: 'https://www.githubstatus.com',
    apiUrl: 'https://www.githubstatus.com/api/v2/status.json',
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    url: 'https://www.cloudflarestatus.com',
    apiUrl: 'https://www.cloudflarestatus.com/api/v2/status.json',
  },
  {
    id: 'vercel',
    name: 'Vercel',
    url: 'https://www.vercel-status.com',
    apiUrl: 'https://www.vercel-status.com/api/v2/status.json',
  },
] as const;

const VALID_INDICATORS = new Set(['none', 'minor', 'major', 'critical']);
const MAX_STATUS_BYTES = 64 * 1024;
const CACHE_TTL_MS = 60_000;

interface StatusPayload {
  checkedAt: string;
  services: {
    id: string;
    name: string;
    url: string;
    indicator: 'none' | 'minor' | 'major' | 'critical' | 'unknown';
    description: string;
  }[];
}

let cache: { expiresAt: number; payload: StatusPayload } | null = null;
let inFlight: Promise<StatusPayload> | null = null;

export const dynamic = 'force-dynamic';

async function readBounded(resp: Response): Promise<string> {
  if (!resp.body) return '';
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_STATUS_BYTES) {
      await reader.cancel();
      throw new Error('Status payload exceeded limit');
    }
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}

async function fetchAllStatuses(): Promise<StatusPayload> {
  const services = await Promise.all(
    ALLOWLIST.map(async (svc) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const resp = await fetch(svc.apiUrl, {
          headers: { Accept: 'application/json' },
          redirect: 'manual',
          signal: controller.signal,
        });
        if (!resp.ok) {
          return {
            id: svc.id,
            name: svc.name,
            url: svc.url,
            indicator: 'unknown' as const,
            description: `状态页响应异常 (HTTP ${resp.status})`,
          };
        }
        const text = await readBounded(resp);
        const json = JSON.parse(text) as {
          status?: { indicator?: unknown; description?: unknown };
        };
        const rawIndicator = typeof json.status?.indicator === 'string' ? json.status.indicator : '';
        const indicator = VALID_INDICATORS.has(rawIndicator)
          ? (rawIndicator as 'none' | 'minor' | 'major' | 'critical')
          : ('unknown' as const);
        const description =
          typeof json.status?.description === 'string'
            ? json.status.description.slice(0, 140)
            : 'Status page reachable';
        return { id: svc.id, name: svc.name, url: svc.url, indicator, description };
      } catch {
        return {
          id: svc.id,
          name: svc.name,
          url: svc.url,
          indicator: 'unknown' as const,
          description: '状态服务暂不可达',
        };
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  return { checkedAt: new Date().toISOString(), services };
}

export async function GET() {
  const now = Date.now();
  if (cache && now < cache.expiresAt) {
    const remainingSec = Math.max(1, Math.floor((cache.expiresAt - now) / 1000));
    return Response.json(cache.payload, {
      headers: { 'Cache-Control': `public, max-age=${remainingSec}` },
    });
  }

  if (!inFlight) {
    inFlight = fetchAllStatuses().finally(() => {
      inFlight = null;
    });
  }
  const payload = await inFlight;
  cache = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
  return Response.json(payload, {
    headers: { 'Cache-Control': `public, max-age=${Math.floor(CACHE_TTL_MS / 1000)}` },
  });
}
