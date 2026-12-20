#!/usr/bin/env node
import fs from 'node:fs';
import { formatReportMarkdown, inspectEndpoint, redactSecret } from './index.js';
import type { ApiProtocol } from '@aiduoduo/price-schema';

const VALUE_FLAGS = new Set(['base-url', 'protocol', 'model', 'timeout', 'format', 'out']);
const BOOL_FLAGS = new Set(['help', 'allow-local-http', 'force']);

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const key = arg.slice(2);
    if (BOOL_FLAGS.has(key)) {
      out[key] = true;
      continue;
    }
    if (VALUE_FLAGS.has(key)) {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        throw new Error(`Flag --${key} requires a value`);
      }
      out[key] = next;
      i++;
      continue;
    }
    throw new Error(`Unknown flag --${key}`);
  }
  return out;
}

const VALID_PROTOCOLS: ApiProtocol[] = [
  'openai-chat',
  'openai-responses',
  'anthropic-messages',
  'gemini-generate-content',
];

async function main() {
  const apiKey = String(process.env.AIDUODUO_INSPECT_KEY || '').trim();
  const args = parseArgs(process.argv.slice(2));
  if (args.help || !args['base-url'] || !args.model) {
    console.log(`Usage (Bash / zsh compatible; replace https://api.example.com/v1 with your trusted endpoint):
  (
    set +x
    printf 'Temporary test API key: ' >&2
    IFS= read -rs AIDUODUO_INSPECT_KEY || exit 1
    printf '\\n' >&2
    [ -n "$AIDUODUO_INSPECT_KEY" ] || exit 1
    AIDUODUO_INSPECT_KEY="$AIDUODUO_INSPECT_KEY" npm run inspect -- \\
      --base-url 'https://api.example.com/v1' \\
      --protocol 'openai-responses' \\
      --model 'gpt-6.2-sol' \\
      [--format json|md] [--out ./inspector-report.json] [--force]
  )

Security Notes:
  - Runs locally on your machine. Your temporary API key is sent directly to the target baseUrl you specify; AIduoduo never receives, proxies, or stores it.
  - Pass the key via AIDUODUO_INSPECT_KEY environment variable (CLI flag keys are intentionally disabled to avoid shell history/process-list exposure).
  - Performs up to 2 requests (non-streaming + streaming) that may incur API charges on the target endpoint.
  - New report files are created with mode 0600 (overwrite refused unless --force) and echoed keys are redacted; review baseUrl, model, and timestamps before sharing.
  - Supported protocols: ${VALID_PROTOCOLS.join(', ')}`);
    process.exit(args.help ? 0 : 1);
  }

  const protocol = String(args.protocol || 'openai-chat') as ApiProtocol;
  if (!VALID_PROTOCOLS.includes(protocol)) {
    throw new Error(`Unsupported --protocol "${protocol}". Expected: ${VALID_PROTOCOLS.join(', ')}`);
  }

  if (!apiKey) {
    throw new Error('Missing AIDUODUO_INSPECT_KEY environment variable.');
  }

  let timeoutMs = 15_000;
  if (typeof args.timeout === 'string') {
    timeoutMs = Number(args.timeout);
    if (!Number.isFinite(timeoutMs) || timeoutMs < 2000 || timeoutMs > 30_000) {
      throw new Error('--timeout must be a finite number between 2000 and 30000 ms');
    }
  }

  if (typeof args.out === 'string' && fs.existsSync(args.out) && !args.force) {
    throw new Error(`Output file "${args.out}" already exists. Pass --force to overwrite.`);
  }

  const report = await inspectEndpoint({
    baseUrl: String(args['base-url']),
    protocol,
    model: String(args.model),
    apiKey,
    timeoutMs,
    allowLocalHttp: args['allow-local-http'] === true,
  });

  const format = String(args.format || 'json');
  const rendered = format === 'md' ? formatReportMarkdown(report) : JSON.stringify(report, null, 2);

  if (typeof args.out === 'string') {
    fs.writeFileSync(args.out, rendered + '\n', { encoding: 'utf8', mode: 0o600 });
    console.log(`Saved sanitized report to ${args.out} (verdict=${report.verdict})`);
  } else {
    console.log(rendered);
  }
}

main().catch((err) => {
  const key = String(process.env.AIDUODUO_INSPECT_KEY || '');
  console.error(redactSecret(err instanceof Error ? err.message : String(err), key));
  process.exit(1);
});
