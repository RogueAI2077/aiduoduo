import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { formatReportMarkdown, inspectEndpoint, normalizeBaseUrl } from '../src/index.js';
import { validateInspectorReport } from '@aiduoduo/price-schema';

test('rejects non-HTTPS, credentials, query strings, and hash fragments in baseUrl', () => {
  assert.throws(() => normalizeBaseUrl('http://169.254.169.254/latest'), /Only HTTPS/);
  assert.throws(() => normalizeBaseUrl('https://user:pass@api.example/v1'), /credentials/);
  assert.throws(() => normalizeBaseUrl('https://api.example/v1?key=secret'), /query strings/);
  assert.throws(() => normalizeBaseUrl('https://api.example/v1#frag'), /query strings/);
  assert.equal(normalizeBaseUrl('https://api.example/v1/'), 'https://api.example/v1');
});

test('passes compatible check on valid OpenAI SSE + accurately measures delayed body read', async () => {
  const secretKey = 'demo-nonstandard-token-99887766';
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const parsed = JSON.parse(body || '{}');
      if (parsed.stream) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: {"choices":[{"delta":{"content":"{\\"ok\\":true}"}}]}\n\n');
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.flushHeaders();
      setTimeout(() => {
        res.end(
          JSON.stringify({
            id: 'chatcmpl-mock-1',
            model: 'gpt-6.2-sol-2026-11-01',
            choices: [{ message: { role: 'assistant', content: '{"ok":true}' } }],
            usage: { prompt_tokens: 18, completion_tokens: 7, total_tokens: 25 },
          }),
        );
      }, 110);
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/v1`;

  try {
    const report = await inspectEndpoint({
      baseUrl,
      protocol: 'openai-chat',
      model: 'gpt-6.2-sol',
      apiKey: secretKey,
      allowLocalHttp: true,
    });
    assert.equal(report.verdict, 'compatible');
    assert.equal(report.upstreamOrigin, 'unverified');
    assert.equal(report.summary.streamingSupported, true);
    assert.equal(report.summary.modelNameMatches, true);
    assert.ok((report.summary.totalLatencyMs ?? 0) >= 95, `expected body latency >=95ms, got ${report.summary.totalLatencyMs}`);
    assert.equal(validateInspectorReport(report).valid, true);
    assert.equal((JSON.stringify(report) + formatReportMarkdown(report)).includes(secretKey), false);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('redacts echoed non-standard secret in success path, flags model mismatch and empty SSE stream', async () => {
  const secretKey = 'custom_echo_secret_XYZ_445566';
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const parsed = JSON.parse(body || '{}');
      if (parsed.stream) {
        // Malformed empty SSE stream with only [DONE]
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }
      // Upstream echoes the secret inside declared model name!
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          model: `wrong-model-${secretKey}`,
          choices: [{ message: { role: 'assistant', content: '{"ok":true}' } }],
          usage: { prompt_tokens: 10, completion_tokens: 5 },
        }),
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  assert.ok(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}/v1`;

  try {
    const report = await inspectEndpoint({
      baseUrl,
      protocol: 'openai-chat',
      model: 'gpt-6.2-sol',
      apiKey: secretKey,
      allowLocalHttp: true,
    });
    assert.equal(report.verdict, 'partial');
    assert.equal(report.summary.modelNameMatches, false);
    assert.equal(report.summary.streamingSupported, false);
    const fullText = JSON.stringify(report) + formatReportMarkdown(report);
    assert.equal(fullText.includes(secretKey), false);
    assert.equal(validateInspectorReport(report).valid, true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
