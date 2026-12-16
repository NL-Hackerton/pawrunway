# E2E results

- Run: 2026-12-16T00:20:29.585Z
- Browser: Chromium (Playwright), against `vite preview` of the production build; `/api/checkout` mocked per test
- Overall: **passed**, 24/24 passed

| Test | Status | Time (ms) |
|---|---|---|
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 0 | passed | 340 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Age 255 (and 300 clamps to 255) | passed | 344 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › empty description | passed | 343 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Fee 3000 (and 99999 clamps to 3000) | passed | 331 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Malay and Chinese text description | passed | 239 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › non-numeric typed | passed | 265 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Photo 0 | passed | 336 |
| flows.spec.ts › boundary inputs (no console errors, values clamped) › Quantity 20 (and 0 clamps to 1) | passed | 240 |
| flows.spec.ts › checkout › API failure shows unavailable state; predictions still work | passed | 422 |
| flows.spec.ts › checkout › API timeout after 5 s shows unavailable state | passed | 5670 |
| flows.spec.ts › checkout › approved donation is recorded in the ledger with matching | passed | 489 |
| flows.spec.ts › checkout › blocked by abuse check shows reasons | passed | 308 |
| flows.spec.ts › checkout › card method shows live fee and net | passed | 333 |
| flows.spec.ts › checkout › declined by bank shows the reason and records nothing | passed | 456 |
| flows.spec.ts › core flow › Bahasa Malaysia toggle translates the main UI | passed | 355 |
| flows.spec.ts › core flow › home shows the feed, banner and two main actions | passed | 325 |
| flows.spec.ts › core flow › new profile -> prediction, goal, factors and tips shown live | passed | 389 |
| flows.spec.ts › core flow › pet page shows bands, goal breakdown, factors and simulated-payment label | passed | 335 |
| flows.spec.ts › resilience and sharing › blocked localStorage: app still works in memory | passed | 487 |
| flows.spec.ts › resilience and sharing › cost calculator scales with MAU and keeps state in the URL | passed | 143 |
| flows.spec.ts › resilience and sharing › damaged share link shows a friendly error | passed | 199 |
| flows.spec.ts › resilience and sharing › model card shows metrics and limitations | passed | 135 |
| flows.spec.ts › resilience and sharing › share link round-trip opens the same campaign on another device | passed | 486 |
| flows.spec.ts › resilience and sharing › widget renders on the partner test page | passed | 177 |
