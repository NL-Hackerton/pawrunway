# E2E results

- Run: 2026-12-16T01:09:37.175Z
- Browser: Chromium (Playwright), against `vite preview` of the production build; `/api/checkout` mocked per test
- Overall: **passed**, 27/27 passed

| Test | Status | Time (ms) |
|---|---|---|
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 0 | passed | 606 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 255 (and 300 clamps to 255) | passed | 632 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › empty description | passed | 615 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Fee 3000 (and 99999 clamps to 3000) | passed | 632 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Malay and Chinese text description | passed | 296 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › non-numeric typed | passed | 361 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Photo 0 | passed | 606 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Quantity 20 (and 0 clamps to 1) | passed | 324 |
| flows.spec.ts › checkout › API failure shows unavailable state; predictions still work | passed | 412 |
| flows.spec.ts › checkout › API timeout after 5 s shows unavailable state | passed | 5751 |
| flows.spec.ts › checkout › approved donation is recorded in the ledger with matching | passed | 602 |
| flows.spec.ts › checkout › blocked by abuse check shows reasons | passed | 441 |
| flows.spec.ts › checkout › card method shows live fee and net | passed | 482 |
| flows.spec.ts › checkout › declined by bank shows the reason and records nothing | passed | 433 |
| flows.spec.ts › core flow › Bahasa Malaysia toggle translates the main UI | passed | 596 |
| flows.spec.ts › core flow › home shows the feed, banner and two main actions | passed | 581 |
| flows.spec.ts › core flow › new profile -> prediction, goal, factors and tips shown live | passed | 661 |
| flows.spec.ts › core flow › pet page shows bands, goal breakdown, factors and simulated-payment label | passed | 568 |
| flows.spec.ts › resilience and sharing › blocked localStorage: app still works in memory | passed | 623 |
| flows.spec.ts › resilience and sharing › cost calculator scales with MAU and keeps state in the URL | passed | 236 |
| flows.spec.ts › resilience and sharing › costs page uses the notebook gzip size and shows the visit-rate sensitivity table | passed | 213 |
| flows.spec.ts › resilience and sharing › damaged share link shows a friendly error | passed | 233 |
| flows.spec.ts › resilience and sharing › model card shows metrics and limitations | passed | 198 |
| flows.spec.ts › resilience and sharing › share link round-trip opens the same campaign on another device | passed | 667 |
| flows.spec.ts › resilience and sharing › widget renders on the partner test page | passed | 179 |
| flows.spec.ts › shared ledger › falls back to this browser’s ledger when /api/ledger fails | passed | 301 |
| flows.spec.ts › shared ledger › uses all-visitor totals and adds this browser’s new gift once | passed | 418 |
