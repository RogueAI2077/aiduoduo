# Security Policy (`SECURITY.md`)

## API Key Handling Boundaries (`@aiduoduo/api-inspector`)
- `@aiduoduo/api-inspector` runs locally on the user's machine. Your temporary API key is transmitted directly from your local terminal to the target `baseUrl` you specify; **AIduoduo Community Edition does not receive, proxy, or store your key**.
- Please use **only low-quota, short-lived temporary test keys issued by the endpoint under test** — never pass a primary production vendor key to an untrusted third-party endpoint.
- The CLI reads keys exclusively from `AIDUODUO_INSPECT_KEY` (disabled as a CLI flag to reduce shell-history/process-table exposure), disables automatic HTTP redirects (`redirect: "manual"`), rejects query strings/hash fragments/credentials in `baseUrl`, sends up to 2 probes (non-streaming + streaming, which may incur API charges on the target endpoint), enforces strict response-size and end-to-end body-read timeouts, creates new report files with restrictive `0600` permissions (refusing overwrite without `--force`; `--force` does not tighten existing file permissions), and applies final output redaction against echoed secrets. Generated reports still contain target `baseUrl`, model name, and timestamps—always review before sharing publicly.
- The web UI (`/api-gateways/inspector`) only parses sanitized JSON reports locally in your browser (128 KiB cap, strict nested schema check) and rejects inputs matching common raw credential patterns.

## Network Diagnostics Boundaries (`/ip` & `/api/status`)
- Opening `/ip` triggers zero automatic business outbound requests, zero Canvas/WebGL fingerprinting, and zero persisted IP history.
- `/api/status` queries only a hardcoded 5-endpoint official Statuspage allowlist with in-flight deduplication, 4s full-body timeout, 64 KiB cap, and `redirect: "manual"`.
- Local `dev` and `start` scripts explicitly set `NEXT_TELEMETRY_DISABLED=1` and bind `127.0.0.1`.

## Reporting a Vulnerability
Please report security issues privately using GitHub Private Vulnerability Reporting (ensure this repository setting is enabled when published). Never include live credentials in any report.
