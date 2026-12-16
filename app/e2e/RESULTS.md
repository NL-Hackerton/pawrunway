# E2E results

- Run: 2026-12-16T00:43:59.840Z
- Browser: Chromium (Playwright), against `vite preview` of the production build; `/api/checkout` mocked per test
- Overall: **passed**, 26/26 passed

| Test | Status | Time (ms) |
|---|---|---|
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 0 | passed | 582 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 255 (and 300 clamps to 255) | passed | 608 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › empty description | passed | 591 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Fee 3000 (and 99999 clamps to 3000) | passed | 584 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Malay and Chinese text description | passed | 250 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › non-numeric typed | passed | 301 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Photo 0 | passed | 578 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Quantity 20 (and 0 clamps to 1) | passed | 287 |
| flows.spec.ts › checkout › API failure shows unavailable state; predictions still work | passed | 415 |
| flows.spec.ts › checkout › API timeout after 5 s shows unavailable state | passed | 5683 |
| flows.spec.ts › checkout › approved donation is recorded in the ledger with matching | passed | 481 |
| flows.spec.ts › checkout › blocked by abuse check shows reasons | passed | 445 |
| flows.spec.ts › checkout › card method shows live fee and net | passed | 335 |
| flows.spec.ts › checkout › declined by bank shows the reason and records nothing | passed | 310 |
| flows.spec.ts › core flow › Bahasa Malaysia toggle translates the main UI | passed | 584 |
| flows.spec.ts › core flow › home shows the feed, banner and two main actions | passed | 563 |
| flows.spec.ts › core flow › new profile -> prediction, goal, factors and tips shown live | passed | 642 |
| flows.spec.ts › core flow › pet page shows bands, goal breakdown, factors and simulated-payment label | passed | 567 |
| flows.spec.ts › resilience and sharing › blocked localStorage: app still works in memory | passed | 520 |
| flows.spec.ts › resilience and sharing › cost calculator scales with MAU and keeps state in the URL | passed | 199 |
| flows.spec.ts › resilience and sharing › damaged share link shows a friendly error | passed | 202 |
| flows.spec.ts › resilience and sharing › model card shows metrics and limitations | passed | 149 |
| flows.spec.ts › resilience and sharing › share link round-trip opens the same campaign on another device | passed | 586 |
| flows.spec.ts › resilience and sharing › widget renders on the partner test page | passed | 189 |
| flows.spec.ts › shared ledger › falls back to this browser’s ledger when /api/ledger fails | passed | 270 |
| flows.spec.ts › shared ledger › uses all-visitor totals and adds this browser’s new gift once | passed | 363 |
