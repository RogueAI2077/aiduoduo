# Official Dataset Changelog

> Automated real-diff-only log for `data/official/`. Entries are appended **only** when official central bank FX rates or primary-source vendor pricing genuinely change—zero empty commits.

## 2027-01-02 — Official API Pricing Update (`Gemini 3.8 Flash` Post-Promo Standard Rates)

- **Trigger**: Automated promo deadline monitor ([Issue #5](https://github.com/RogueAI2077/aiduoduo/issues/5)) + manual verification against [Google Gemini API Pricing](https://aistudio.google.com/docs/pricing).
- **Updated Model (`google-gemini-3-8-flash`)**: Introductory promotional rates ended on `2026-12-31` and transitioned to standard paid rates on `2027-01-01`:
  - Input: `$0.75 → $1.50` / 1M tokens
  - Cached Input: `$0.075 → $0.15` / 1M tokens
  - Output: `$3.75 → $7.50` / 1M tokens
  - Removed expired `promoEndsAt: "2026-12-31"` and updated `verifiedAt` to `2027-01-02`.

## 2026-12-31 — Official ECB Reference FX Sync

- **Source**: [European Central Bank (ECB) Euro Foreign Exchange Reference Rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)
- **Core FX Deltas (per 1 USD)**: CNY `6.6621 → 6.6665` (+0.07%) · JPY `162.53 → 162.6` (+0.04%) · GBP `0.787468 → 0.786963` (-0.06%) · EUR `0.943663 → 0.944733` (+0.11%) · MXN `19.9287 → 20.0301` (+0.51%) · INR `93.6798 → 93.5326` (-0.16%) · BRL `5.6718 → 5.7177` (+0.81%)

## 2026-12-30 — Official ECB Reference FX Sync

- **Source**: [European Central Bank (ECB) Euro Foreign Exchange Reference Rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)
- **Core FX Deltas (per 1 USD)**: CNY `6.6726 → 6.6621` (-0.16%) · JPY `162.79 → 162.53` (-0.16%) · GBP `0.782358 → 0.787468` (+0.65%) · EUR `0.93791 → 0.943663` (+0.61%) · MXN `19.8971 → 19.9287` (+0.16%) · INR `93.5725 → 93.6798` (+0.11%) · BRL `5.6804 → 5.6718` (-0.15%)

## 2026-12-29 — Official ECB Reference FX Sync

- **Source**: [European Central Bank (ECB) Euro Foreign Exchange Reference Rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)
- **Core FX Deltas (per 1 USD)**: CNY `6.6831 → 6.6726` (-0.16%) · JPY `162.57 → 162.79` (+0.14%) · GBP `0.782411 → 0.782358` (-0.01%) · EUR `0.936593 → 0.93791` (+0.14%) · MXN `19.9578 → 19.8971` (-0.30%) · INR `93.4958 → 93.5725` (+0.08%) · BRL `5.6777 → 5.6804` (+0.05%)

## 2026-12-28 — Official ECB Reference FX Sync

- **Source**: [European Central Bank (ECB) Euro Foreign Exchange Reference Rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)
- **Core FX Deltas (per 1 USD)**: CNY `6.6791 → 6.6831` (+0.06%) · JPY `161.95 → 162.57` (+0.38%) · GBP `0.782777 → 0.782411` (-0.05%) · EUR `0.935016 → 0.936593` (+0.17%) · MXN `19.9364 → 19.9578` (+0.11%) · INR `92.8943 → 93.4958` (+0.65%) · BRL `5.6492 → 5.6777` (+0.50%)

## 2026-12-25 — Official API Pricing Expansion (+14 Primary-Source Verified Models)

- **Coverage**: Expanded `data/official/api-prices.json` from 16 models (5 providers) to **30 official models across 7 providers** (`OpenAI`, `Anthropic`, `Google`, `DeepSeek`, `xAI`, `Z.ai (GLM)`, `MiniMax`).
- **Newly Added Models (all verified directly from official vendor documentation)**:
  - **OpenAI**: `GPT-5.4 mini` (`$0.75 / $0.075 / $4.50`, 400K ctx, Batch 50%) · `GPT-5.4 nano` (`$0.20 / $0.02 / $1.25`, 400K ctx, Batch 50%)
  - **Anthropic**: `Claude Opus 5.6` (`$4 / $0.20 / $20`, 1M ctx, Batch 50%) · `Claude Sonnet 5.6` (`$2 / $0.10 / $10`, 1M ctx, Batch 50%)
  - **DeepSeek**: `DeepSeek V4 Pro (错峰/周末)` (`$0.66 / $0.022 / $1.98`, 50% off-peak) · `DeepSeek V4.1 Flash (错峰/周末)` (`$0.15 / $0.003 / $0.60`, 50% off-peak)
  - **xAI**: `Grok 4.6` (`$2 / $0.50 / $6`, 500K ctx) · `Grok 4.5` (`$2 / $0.30 / $6`, lower cached input) · `Grok 4.3` (`$1.25 / $0.20 / $2.50`, 1M ctx)
  - **Z.ai (GLM)**: `GLM-5.4` (`$1.40 / $0.26 / $4.40`, 1M ctx) · `GLM-5.3-FlashX` (`$0.37 / $0.075 / $1.25`, 1M ctx) · `GLM-5.3-Flash` (`$0.15 / $0.03 / $0.50`, 1M ctx)
  - **MiniMax**: `MiniMax-M4` (`$0.80 / $0.05 / $3.10`, 1M ctx) · `MiniMax-M3.1-Flash` (`$0.15 / $0.015 / $0.60`, 1M ctx)
- **Automation Added**: Introduced `.github/workflows/sync-official-data.yml` + `scripts/sync-official-data.mjs` (weekday ECB FX real-diff-only sync with ±20% sanity guard + non-destructive vendor pricing drift & `promoEndsAt` expiry monitor).

## 2026-12-24 — Official ECB Reference FX Sync

- **Source**: [European Central Bank (ECB) Euro Foreign Exchange Reference Rates](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)
- **Core FX Deltas (per 1 USD)**: CNY `6.7032 → 6.6791` (-0.36%) · JPY `161.3 → 161.95` (+0.40%) · GBP `0.781647 → 0.782777` (+0.14%) · EUR `0.93423 → 0.935016` (+0.08%) · MXN `20.0927 → 19.9364` (-0.78%) · INR `92.3659 → 92.8943` (+0.57%) · BRL `5.6801 → 5.6492` (-0.54%)
- **Newly Added ECB Currencies**: `PHP`, `TRY`, `AUD`, `CAD`, `HKD`, `KRW`, `SGD`, `THB`, `MYR`, `IDR`, `CHF`, `ZAR`
