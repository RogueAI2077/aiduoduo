import type {
  ApiProtocol,
  InspectorCheckResult,
  InspectorReport,
  InspectorVerdict,
} from '@aiduoduo/price-schema';

export interface InspectOptions {
  baseUrl: string;
  protocol: ApiProtocol;
  model: string;
  apiKey: string;
  timeoutMs?: number;
  allowLocalHttp?: boolean;
}

const MAX_RESPONSE_BYTES = 256 * 1024;
const DISCLAIMER =
  'Protocol and latency inspection verifies HTTP/SSE formatting, declared model metadata, usage fields, and JSON text output behavior. It cannot prove upstream contractual authorization.';

export function redactSecret(text: string, secret: string): string {
  let out = String(text);
  if (secret && secret.length >= 4) {
    out = out.split(secret).join('[REDACTED]');
    try {
      const encoded = encodeURIComponent(secret);
      if (encoded !== secret) out = out.split(encoded).join('[REDACTED]');
    } catch {
      // ignore encoding error
    }
  }
  return out
    .replace(/\bsk-[A-Za-z0-9_-]{12,}\b/g, '[REDACTED_KEY]')
    .replace(/\bAIza[0-9A-Za-z_-]{16,}\b/g, '[REDACTED_KEY]')
    .replace(/\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi, 'Bearer [REDACTED_KEY]');
}

function sanitizeField(text: string, secret: string, maxLen = 200): string {
  return redactSecret(text, secret)
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[`<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function normalizeBaseUrl(raw: string, allowLocalHttp = false): string {
  const parsed = new URL(raw.trim());
  if (parsed.username || parsed.password) {
    throw new Error('baseUrl must not include embedded credentials');
  }
  if (parsed.search || parsed.hash) {
    throw new Error('baseUrl must not include query strings or hash fragments');
  }
  const isLoopback =
    parsed.hostname === '127.0.0.1' ||
    parsed.hostname === 'localhost' ||
    parsed.hostname === '[::1]';
  if (parsed.protocol !== 'https:' && !(allowLocalHttp && parsed.protocol === 'http:' && isLoopback)) {
    throw new Error('Only HTTPS base URLs are allowed (pass allowLocalHttp for localhost testing)');
  }
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.origin}${cleanPath}`;
}

export function isModelMatch(requested: string, declared: string | null): boolean | null {
  if (!declared) return null;
  const req = requested.trim().toLowerCase();
  const dec = declared.trim().toLowerCase();
  if (!req || !dec) return null;
  if (dec === req) return true;
  // Allow dated vendor snapshot suffixes such as "gpt-6.2-sol-2026-11-01"
  if (dec.startsWith(`${req}-`) || dec.startsWith(`${req}:`)) return true;
  return false;
}

function buildProbeRequest(opts: InspectOptions, streaming: boolean): {
  url: string;
  headers: Record<string, string>;
  body: string;
} {
  const base = normalizeBaseUrl(opts.baseUrl, opts.allowLocalHttp);
  if (opts.protocol === 'anthropic-messages') {
    return {
      url: `${base}/messages`,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': opts.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: 48,
        stream: streaming,
        messages: [{ role: 'user', content: 'Reply strictly with JSON: {"ok":true}' }],
      }),
    };
  }
  if (opts.protocol === 'gemini-generate-content') {
    const action = streaming ? 'streamGenerateContent?alt=sse' : 'generateContent';
    return {
      url: `${base}/models/${encodeURIComponent(opts.model)}:${action}`,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': opts.apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Reply strictly with JSON: {"ok":true}' }] }],
        generationConfig: { maxOutputTokens: 48 },
      }),
    };
  }
  if (opts.protocol === 'openai-responses') {
    return {
      url: `${base}/responses`,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.apiKey}`,
      },
      body: JSON.stringify({
        model: opts.model,
        max_output_tokens: 48,
        stream: streaming,
        input: 'Reply strictly with JSON: {"ok":true}',
      }),
    };
  }
  return {
    url: `${base}/chat/completions`,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: 48,
      temperature: 0,
      stream: streaming,
      messages: [{ role: 'user', content: 'Reply strictly with JSON: {"ok":true}' }],
    }),
  };
}

async function readBoundedText(resp: Response): Promise<string> {
  if (!resp.body) return '';
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error(`Response exceeded ${MAX_RESPONSE_BYTES} byte safety cap`);
    }
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}

function extractResponsesOutputText(payload: Record<string, unknown>): string {
  if (typeof payload.output_text === 'string' && payload.output_text.trim()) {
    return payload.output_text;
  }
  const output = Array.isArray(payload.output) ? payload.output : [];
  const pieces: string[] = [];
  for (const item of output) {
    if (!item || typeof item !== 'object') continue;
    const content = (item as { content?: unknown }).content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      if (part && typeof part === 'object' && 'text' in part && typeof (part as { text: unknown }).text === 'string') {
        pieces.push((part as { text: string }).text);
      }
    }
  }
  return pieces.join('');
}

function extractTextAndUsage(protocol: ApiProtocol, payload: Record<string, unknown>): {
  declaredModel: string | null;
  text: string;
  usageComplete: boolean;
} {
  if (protocol === 'anthropic-messages') {
    const content = Array.isArray(payload.content) ? payload.content : [];
    const text = content
      .map((item) =>
        item && typeof item === 'object' && 'text' in item && typeof (item as { text: unknown }).text === 'string'
          ? (item as { text: string }).text
          : '',
      )
      .join('');
    const usage = payload.usage as Record<string, unknown> | undefined;
    const usageComplete =
      !!usage && typeof usage.input_tokens === 'number' && typeof usage.output_tokens === 'number';
    return {
      declaredModel: typeof payload.model === 'string' ? payload.model : null,
      text,
      usageComplete,
    };
  }
  if (protocol === 'gemini-generate-content') {
    const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];
    const first = candidates[0] as { content?: { parts?: Array<{ text?: string }> } } | undefined;
    const text = (first?.content?.parts || []).map((p) => p.text || '').join('');
    const meta = payload.usageMetadata as Record<string, unknown> | undefined;
    const usageComplete =
      !!meta && typeof meta.promptTokenCount === 'number' && typeof meta.candidatesTokenCount === 'number';
    return {
      declaredModel: typeof payload.modelVersion === 'string' ? payload.modelVersion : null,
      text,
      usageComplete,
    };
  }
  if (protocol === 'openai-responses') {
    const text = extractResponsesOutputText(payload);
    const usage = payload.usage as Record<string, unknown> | undefined;
    const usageComplete =
      !!usage && typeof usage.input_tokens === 'number' && typeof usage.output_tokens === 'number';
    return {
      declaredModel: typeof payload.model === 'string' ? payload.model : null,
      text,
      usageComplete,
    };
  }
  const choices = Array.isArray(payload.choices) ? payload.choices : [];
  const first = choices[0] as { message?: { content?: string } } | undefined;
  const usage = payload.usage as Record<string, unknown> | undefined;
  const usageComplete =
    !!usage && typeof usage.prompt_tokens === 'number' && typeof usage.completion_tokens === 'number';
  return {
    declaredModel: typeof payload.model === 'string' ? payload.model : null,
    text: first?.message?.content || '',
    usageComplete,
  };
}

function extractSseDeltaText(protocol: ApiProtocol, dataPayload: string): string {
  const trimmed = dataPayload.trim();
  if (!trimmed || trimmed === '[DONE]') return '';
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    if (protocol === 'anthropic-messages') {
      const delta = parsed.delta as { text?: string } | undefined;
      return typeof delta?.text === 'string' ? delta.text : '';
    }
    if (protocol === 'gemini-generate-content') {
      const candidates = Array.isArray(parsed.candidates) ? parsed.candidates : [];
      const first = candidates[0] as { content?: { parts?: Array<{ text?: string }> } } | undefined;
      return (first?.content?.parts || []).map((p) => p.text || '').join('');
    }
    if (protocol === 'openai-responses') {
      if (typeof parsed.delta === 'string') return parsed.delta;
      return extractResponsesOutputText(parsed);
    }
    const choices = Array.isArray(parsed.choices) ? parsed.choices : [];
    const first = choices[0] as { delta?: { content?: string } } | undefined;
    return typeof first?.delta?.content === 'string' ? first.delta.content : '';
  } catch {
    return '';
  }
}

export async function inspectEndpoint(opts: InspectOptions): Promise<InspectorReport> {
  const timeoutMs = Math.min(30_000, Math.max(2_000, Number.isFinite(opts.timeoutMs) ? opts.timeoutMs! : 15_000));
  const sanitizedBaseUrl = normalizeBaseUrl(opts.baseUrl, opts.allowLocalHttp);
  const safeRequestedModel = sanitizeField(opts.model, opts.apiKey, 120);
  const checks: InspectorCheckResult[] = [];

  let httpStatus: number | null = null;
  let declaredModel: string | null = null;
  let modelNameMatches: boolean | null = null;
  let totalLatencyMs: number | null = null;
  let firstByteMs: number | null = null;
  let ttftMs: number | null = null;
  let streamingSupported: boolean | null = null;
  let usageFieldsComplete: boolean | null = null;
  let jsonTextOutputPassed: boolean | null = null;

  // 1) Non-streaming protocol + usage + JSON text output probe (timeout covers full body read!)
  {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const req = buildProbeRequest(opts, false);
      const start = performance.now();
      const resp = await fetch(req.url, {
        method: 'POST',
        headers: req.headers,
        body: req.body,
        redirect: 'manual',
        signal: controller.signal,
      });
      httpStatus = resp.status;

      if (resp.status >= 300 && resp.status < 400) {
        totalLatencyMs = Math.round(performance.now() - start);
        checks.push({
          id: 'connectivity',
          label: 'HTTP 连通性与响应解析',
          status: 'fail',
          detail: `Blocked HTTP ${resp.status} redirect to protect API credentials.`,
        });
      } else if (!resp.ok) {
        totalLatencyMs = Math.round(performance.now() - start);
        checks.push({
          id: 'connectivity',
          label: 'HTTP 连通性与响应解析',
          status: 'fail',
          detail: `Upstream returned HTTP ${resp.status} in ${totalLatencyMs} ms.`,
        });
      } else {
        const rawText = await readBoundedText(resp);
        totalLatencyMs = Math.round(performance.now() - start);
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        const extracted = extractTextAndUsage(opts.protocol, parsed);
        declaredModel = extracted.declaredModel ? sanitizeField(extracted.declaredModel, opts.apiKey, 120) : null;
        modelNameMatches = isModelMatch(safeRequestedModel, declaredModel);
        usageFieldsComplete = extracted.usageComplete;

        checks.push({
          id: 'connectivity',
          label: 'HTTP 连通性与响应解析',
          status: 'pass',
          detail: `HTTP 200 in ${totalLatencyMs} ms (full body read, 0 redirects).`,
        });
        checks.push({
          id: 'model-match',
          label: '声明模型名一致性',
          status: modelNameMatches === true ? 'pass' : 'warn',
          detail:
            modelNameMatches === true
              ? `Declared model matches requested model (${declaredModel}).`
              : declaredModel
                ? `Declared model "${declaredModel}" differs from requested "${safeRequestedModel}".`
                : 'Response omitted model identifier field.',
        });
        checks.push({
          id: 'usage-schema',
          label: 'Usage 计费字段完整性',
          status: usageFieldsComplete ? 'pass' : 'warn',
          detail: usageFieldsComplete
            ? 'Returned numeric input and output token counts.'
            : 'Response omitted standard token usage counters.',
        });

        const jsonMatch = extracted.text.match(/\{[\s\S]*\}/);
        try {
          const candidate = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
          jsonTextOutputPassed = !!(candidate && typeof candidate === 'object' && candidate.ok === true);
        } catch {
          jsonTextOutputPassed = false;
        }
        checks.push({
          id: 'json-text-output',
          label: 'JSON 文本输出测试',
          status: jsonTextOutputPassed ? 'pass' : 'warn',
          detail: jsonTextOutputPassed
            ? 'Parsed strict {"ok":true} payload from response text.'
            : 'Response text did not conform to strict {"ok":true} JSON.',
        });
      }
    } catch (err) {
      const message = sanitizeField(err instanceof Error ? err.message : String(err), opts.apiKey, 240);
      checks.push({
        id: 'connectivity',
        label: 'HTTP 连通性与响应解析',
        status: 'fail',
        detail: `Request failed: ${message}`,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  // 2) Streaming SSE probe: require event-stream or valid parsed SSE JSON text deltas
  if (httpStatus === 200) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const req = buildProbeRequest(opts, true);
      const start = performance.now();
      const resp = await fetch(req.url, {
        method: 'POST',
        headers: req.headers,
        body: req.body,
        redirect: 'manual',
        signal: controller.signal,
      });
      if (resp.ok && resp.body) {
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        const isEventStream = contentType.includes('text/event-stream');
        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let bytes = 0;
        let buffer = '';
        let deltaTextCount = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (firstByteMs === null && value.byteLength > 0) {
            firstByteMs = Math.round(performance.now() - start);
          }
          bytes += value.byteLength;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const delta = extractSseDeltaText(opts.protocol, line.slice(5));
            if (delta.length > 0) {
              deltaTextCount++;
              if (ttftMs === null) ttftMs = Math.round(performance.now() - start);
            }
          }
          if (bytes > MAX_RESPONSE_BYTES) {
            await reader.cancel();
            break;
          }
        }
        if (buffer.startsWith('data:')) {
          const delta = extractSseDeltaText(opts.protocol, buffer.slice(5));
          if (delta.length > 0) {
            deltaTextCount++;
            if (ttftMs === null) ttftMs = Math.round(performance.now() - start);
          }
        }
        streamingSupported = isEventStream && deltaTextCount > 0;
        checks.push({
          id: 'streaming-sse',
          label: 'SSE 流式有效文本与首字延迟 (TTFT)',
          status: streamingSupported ? 'pass' : 'warn',
          detail: streamingSupported
            ? `Parsed ${deltaTextCount} SSE text delta frame(s); first-byte=${firstByteMs} ms, TTFT=${ttftMs} ms.`
            : !isEventStream
              ? `Response Content-Type was "${sanitizeField(contentType || 'none', opts.apiKey, 60)}" rather than text/event-stream.`
              : 'Stream returned no parseable non-empty text delta frames.',
        });
      } else {
        streamingSupported = false;
        checks.push({
          id: 'streaming-sse',
          label: 'SSE 流式有效文本与首字延迟 (TTFT)',
          status: 'warn',
          detail: `Streaming probe returned HTTP ${resp.status}.`,
        });
      }
    } catch (err) {
      streamingSupported = false;
      const message = sanitizeField(err instanceof Error ? err.message : String(err), opts.apiKey, 240);
      checks.push({
        id: 'streaming-sse',
        label: 'SSE 流式有效文本与首字延迟 (TTFT)',
        status: 'warn',
        detail: `Streaming probe failed: ${message}`,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  let verdict: InspectorVerdict = 'insufficient_evidence';
  const failedConnectivity = checks.some((c) => c.id === 'connectivity' && c.status === 'fail');
  if (failedConnectivity) {
    verdict = 'failed';
  } else if (
    streamingSupported === true &&
    usageFieldsComplete === true &&
    jsonTextOutputPassed === true &&
    modelNameMatches === true
  ) {
    verdict = 'compatible';
  } else if (httpStatus === 200) {
    verdict = 'partial';
  }

  const report: InspectorReport = {
    schemaVersion: '1.1.0',
    tool: '@aiduoduo/api-inspector',
    toolVersion: '1.0.0',
    generatedAt: new Date().toISOString(),
    target: {
      baseUrl: sanitizeField(sanitizedBaseUrl, opts.apiKey, 240),
      protocol: opts.protocol,
      requestedModel: safeRequestedModel,
    },
    verdict,
    upstreamOrigin: 'unverified',
    disclaimer: DISCLAIMER,
    summary: {
      httpStatus,
      declaredModel,
      modelNameMatches,
      firstByteMs,
      ttftMs,
      totalLatencyMs,
      streamingSupported,
      usageFieldsComplete,
      jsonTextOutputPassed,
    },
    checks: checks.map((c) => ({
      ...c,
      detail: sanitizeField(c.detail, opts.apiKey, 360),
    })),
  };

  // Final output barrier: guarantee raw secret never survives anywhere in serialized JSON
  const serialized = JSON.stringify(report);
  if (opts.apiKey && opts.apiKey.length >= 4 && serialized.includes(opts.apiKey)) {
    return JSON.parse(redactSecret(serialized, opts.apiKey)) as InspectorReport;
  }
  return report;
}

export function formatReportMarkdown(report: InspectorReport): string {
  const esc = (s: string) => s.replace(/[`<>\r\n]/g, ' ');
  const lines = [
    '# AIduoduo API Protocol & Performance Report',
    '',
    `- **Generated**: ${esc(report.generatedAt)}`,
    `- **Target**: \`${esc(report.target.baseUrl)}\` (\`${esc(report.target.protocol)}\`)`,
    `- **Requested Model**: \`${esc(report.target.requestedModel)}\``,
    `- **Declared Model**: \`${esc(report.summary.declaredModel ?? 'unknown')}\``,
    `- **Verdict**: \`${report.verdict}\` | **Upstream Origin**: \`${report.upstreamOrigin}\``,
    `- **Latency**: First-Byte ${report.summary.firstByteMs ?? 'N/A'} ms / TTFT ${report.summary.ttftMs ?? 'N/A'} ms / Total ${report.summary.totalLatencyMs ?? 'N/A'} ms`,
    '',
    '## Checks',
    ...report.checks.map((c) => `- [${c.status.toUpperCase()}] **${esc(c.label)}**: ${esc(c.detail)}`),
    '',
    `> ${esc(report.disclaimer)}`,
  ];
  return lines.join('\n');
}
