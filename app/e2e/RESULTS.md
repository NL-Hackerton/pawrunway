# E2E results

- Run: 2026-12-16T01:02:10.182Z
- Browser: Chromium (Playwright), against `vite preview` of the production build; `/api/checkout` mocked per test
- Overall: **passed**, 27/27 passed

| Test | Status | Time (ms) |
|---|---|---|
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 0 | passed | 368 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 255 (and 300 clamps to 255) | passed | 383 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › empty description | passed | 355 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Fee 3000 (and 99999 clamps to 3000) | passed | 402 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Malay and Chinese text description | passed | 217 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › non-numeric typed | passed | 297 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Photo 0 | passed | 356 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Quantity 20 (and 0 clamps to 1) | passed | 241 |
| flows.spec.ts › checkout › API failure shows unavailable state; predictions still work | passed | 413 |
| flows.spec.ts › checkout › API timeout after 5 s shows unavailable state | passed | 5683 |
| flows.spec.ts › checkout › approved donation is recorded in the ledger with matching | passed | 492 |
| flows.spec.ts › checkout › blocked by abuse check shows reasons | passed | 390 |
| flows.spec.ts › checkout › card method shows live fee and net | passed | 387 |
| flows.spec.ts › checkout › declined by bank shows the reason and records nothing | passed | 369 |
| flows.spec.ts › core flow › Bahasa Malaysia toggle translates the main UI | passed | 377 |
| flows.spec.ts › core flow › home shows the feed, banner and two main actions | passed | 353 |
| flows.spec.ts › core flow › new profile -> prediction, goal, factors and tips shown live | passed | 427 |
| flows.spec.ts › core flow › pet page shows bands, goal breakdown, factors and simulated-payment label | passed | 347 |
| flows.spec.ts › resilience and sharing › blocked localStorage: app still works in memory | passed | 436 |
| flows.spec.ts › resilience and sharing › cost calculator scales with MAU and keeps state in the URL | passed | 191 |
| flows.spec.ts › resilience and sharing › costs page uses the notebook gzip size and shows the visit-rate sensitivity table | passed | 181 |
| flows.spec.ts › resilience and sharing › damaged share link shows a friendly error | passed | 203 |
| flows.spec.ts › resilience and sharing › model card shows metrics and limitations | passed | 219 |
| flows.spec.ts › resilience and sharing › share link round-trip opens the same campaign on another device | passed | 566 |
| flows.spec.ts › resilience and sharing › widget renders on the partner test page | passed | 177 |
| flows.spec.ts › shared ledger › falls back to this browser’s ledger when /api/ledger fails | passed | 259 |
| flows.spec.ts › shared ledger › uses all-visitor totals and adds this browser’s new gift once | passed | 345 |
