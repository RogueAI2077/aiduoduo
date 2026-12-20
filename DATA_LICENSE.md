# Data & Content License (`DATA_LICENSE.md`)

Different datasets, documentation, and showcase assets in this repository carry distinct provenance and licensing terms:

1. **Synthetic Demo Fixtures & Schemas (`data/demo/*`, `data/schemas/*`) — CC0 1.0 Public Domain Dedication**
   - Synthetic merchant profiles, demo offers, demo API gateway profiles, sample inspector reports, and JSON schemas use reserved RFC 2606 `.example` domains and may be freely reused without restriction.
2. **Verified Official Pricing Snapshots (`data/official/*`) — Non-Commercial Research & Attribution**
   - Official vendor subscription prices, official API rates, and IMF representative exchange rates are factual observations compiled from public pages with direct `sourceUrl` and `verifiedAt` / `asOf` timestamps.
   - Permitted for inspection, verification, and non-commercial research with link attribution to this repository. Commercial redistribution as a competing paid dataset requires prior written permission.
3. **Original Guides, Docs & Showcase Screenshots (`docs/*`, `README.md`, `assets/*`, and prose text in `apps/web/src/lib/guides-data.ts`)**
   - Copyright (c) 2026 AIduoduo (AI多多网). Permitted for reading, quoting short excerpts with attribution, and non-commercial reference. Full republication or commercial reuse of showcase screenshots (`assets/*`) requires prior written permission.
   - Where `apps/web/src/lib/guides-data.ts` contains both TypeScript structure and Chinese editorial prose, the code structure follows `LICENSE` Section 2 while the editorial prose follows this `DATA_LICENSE.md` Section 3.
