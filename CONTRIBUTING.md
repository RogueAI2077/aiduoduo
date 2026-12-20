# Contributing to AIduoduo Community Edition

We welcome transparent, verifiable contributions:

- Freshly verified official subscription or official API price updates (with clickable official `sourceUrl`, `verifiedAt`, and explicit billing-period evidence).
- Bug fixes, protocol coverage, and unit tests for `@aiduoduo/price-schema`, `@aiduoduo/subscription-math`, and `@aiduoduo/api-inspector`.
- UI accessibility fixes, documentation improvements, and original user guides.

## Contribution Licensing
By submitting a Pull Request or patch to this repository, you agree that your contribution is licensed under the license applicable to the modified directory:
- Changes under `packages/*`, `scripts/*`, or root build configs: **MIT License**.
- Changes under `apps/web/*`: **Source-Available Non-Commercial License** (`LICENSE` Section 2), with permission for project maintainers to include your contribution in AIduoduo releases.
- Changes under `data/*` or `docs/*`: **`DATA_LICENSE.md`**.

## Hard Boundaries (Contributions We Will Reject)
1. **No access-control circumvention**: Do not submit scrapers or scripts that bypass CAPTCHAs, WAFs, login walls, or paywalls.
2. **No prohibited categories**: Do not submit SMS/phone verification listings, account trading, credential-sharing pools, identity/KYC services, or reverse-engineered consumer web-session API pools.
3. **No secrets or real keys**: Never commit real API keys, tokens, cookies, or personal contact info.
4. **No commercial promotion in Issues/PRs**: Do not use GitHub Issues or Pull Requests to post merchant advertisements, affiliate links, or commercial listing spam.

## Local Verification Before Opening a PR

```bash
npm install
npm run test
npm run typecheck
npm run build
```
