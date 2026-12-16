# PawRunway

PawRunway is a digital fundraising web app for rescued animals. An adoption-speed model (LightGBM, trained on the PetFinder.my Kaggle starter data) predicts how long each animal is likely to wait. That prediction sets the animal's **care runway**, a fundraising goal made of care days × daily care cost plus missing vet items. The same prediction ranks the donor feed and steers a corporate matching pool toward long-stay animals, with equity caps.

**Demo only:** all animal profiles are synthetic, payments are simulated (no money moves), and the app makes no requests to PetFinder.my.

## Features

- **Sponsor feed** (`#/`): synthetic profiles with likely wait, P(100+ days), goal progress and a "Match 1:1" badge. Sort by "Needs you most" (P(100+ days) × remaining goal), "Newest" or "Closest to goal"; filter by species. Sort and filter state is kept in the URL.
- **Pet page** (`#/pet/:id`): distribution over the five wait bands, expected days, goal breakdown, top 3 factors (Saabas path attribution), care-day release rules, one-time or monthly sponsorship, fees per payment method, and a demo outcome selector (auto risk check, forced bank decline, card-testing burst).
- **Add a pet** (`#/add`): rescuer form with live prediction, goal and what-if tips. Publishing saves the campaign in the browser and creates a shareable link (`#/c/<data>`) plus a widget embed tag.
- **Public ledger** (`#/ledger`): money received, matched, fees, net, released per simulated care day, and remaining, per animal, from every visitor's simulated donations (shared ledger) with a separate "Your browser" list; matching-pool allocation with equity metrics; money-flow diagram.
- **Costs** (`#/costs`): operating cost versus funds raised for 100–100,000 monthly active users and three scenarios.
- **Model card** (`#/model`): validation, metrics, calibration, subgroups, negative results and limitations.
- **Embed widget** (`/widget.js`, see [WIDGET.md](WIDGET.md)) and a partner test page (`/widget-demo.html`).
- English and Bahasa Malaysia, mobile-first, keyboard-accessible, and still usable when browser storage is blocked.

## Run

```bash
npm install
npm run dev          # app at http://localhost:5173 (checkout API not served; payments show "unavailable")
npm run build        # dist/ (app, widget-demo.html, widget.js)
npm run preview      # serve dist/ at http://localhost:4173
```

The function sources are `server/checkout.ts` and `server/ledger.ts`; `npm run build:api` bundles them (with `@vercel/blob`) into `api/checkout.mjs` and `api/ledger.mjs`, which run on Vercel. The shared ledger needs a private Vercel Blob store linked to the project (`BLOB_READ_WRITE_TOKEN`). Without it, the API reports `shared:false` and the app falls back to the per-browser ledger. `vercel dev` serves the app and the functions together.

## Test

```bash
npm run typecheck
npm test                          # vitest: parity, goal formula, features, abuse, fees, matching, checkout handler
npx playwright install chromium   # once
npm run build && npm run e2e      # Playwright E2E against vite preview; writes e2e/RESULTS.md
```

`tests/parity.test.ts` loads `public/model/parity.json` (200 rows scored by the notebook) and requires the browser evaluator to match within 1e-9.

## Architecture

```
public/model/*.json, public/data/demo_pets.json   <- written by the notebook only (read-only here)
src/model/gbm.ts        tree evaluator, softmax, Saabas attribution (same algorithm as the notebook)
src/model/features.ts   form -> 21-feature vector (order from meta.features), clamping, word count
src/model/goal.ts       expected days, care cost, vet items, total goal (= notebook care_goal)
src/model/whatif.ts     candidate profile edits re-scored; only tips that lower P(100+ days)
src/model/matching.ts   equity-capped matching allocation (rescuer cap 25%, fast-adopter floor 15%)
src/model/abuse.ts      checkout abuse score + rules (shared by the browser and the function)
src/payments/           fees/routing (from meta.fees) and the checkout client (5 s timeout)
server/checkout.ts      Checkout function source (bundled to api/checkout.mjs): validation, counters, risk decision
server/ledger.ts        Shared ledger (bundled to api/ledger.mjs): blob pathname records, aggregation, GET /api/ledger
src/pages/*             hash-routed Preact pages; src/i18n.ts EN/BM strings
src/widget.ts           embed widget, built as an IIFE without Preact
```

- All numeric constants (care costs, band days, fees, matching rules) come from `meta.json`.
- Model files are fetched lazily, once per page load, and kept in memory. Inference costs RM0 because it runs in the visitor's browser.
- Build output (gzip): app JS about 32 KB, CSS about 3 KB, widget about 3.5 KB. `stay_model.json` is 393 KB raw and 107 KB gzip (level 9, computed at build time).

## Simulated payments and abuse protection

`POST /api/checkout` never contacts a payment gateway. It accepts only `application/json` and validates the request (whole-ringgit amount from 5 to 5000, known method, a card token for card payments, well-formed IDs). It counts risky attempts per IP over 10 minutes (card payments, declines and blocks; approved wallet and FPX gifts are not counted, so donors who share one NAT address are not blocked), cards per device over 1 hour and declines per device over 1 hour. The "card-testing burst" demo uses `scenario: "attack-demo"`, which is scored the same way but counted separately, so the demo cannot block the visitor's own donations. To protect the shared ledger and matching pool, each network (IP) and each device may make at most 10 approved gifts per 10 minutes; further gifts are blocked. The 1:1 match is capped at RM100 per gift and RM200 per network per 24 hours. It then scores the attempt with the logistic model in `abuse_model.json`, which was trained on documented **synthetic** card-testing logs. The response is `approved`, `declined` (simulated bank decline) or `blocked`, with readable reasons, a `SIM-` receipt id and the fee route. Counters live in one function instance's memory, which is a demo limitation; a production setup would use a shared store (Cloudflare Durable Object or Redis) and Turnstile.

## Shared simulated ledger

Each approved simulated donation is written as one private Vercel Blob. The pathname holds the whole record, so listing the prefix rebuilds the ledger without reading any blob:
`ledger/v1/{tsMs}_{petId}_{amountRm}_{matchedRm}_{feeCents}_{method}_{recurring0|1}_{receiptId}.json`.
No IP address, device fingerprint or card token is stored. Only synthetic demo pets (`demo-###`) and published campaigns (`c-…`) are shared. The server clamps the 1:1 match the client asks for to the gift amount and to the shared RM3,000 synthetic pool. The write has a 1.5 s timeout; if it fails, the payment still succeeds with `shared:false` and stays in this browser's ledger.

`GET /api/ledger` returns totals, pool use, per-animal sums and the 50 most recent records. Results are cached for 30 s per instance and for a few seconds at the CDN, and each IP is limited to 60 requests per minute. The app shows these "All visitors (simulated)" totals and adds this browser's donations that are not in them yet, counting each receipt once. If the endpoint fails, the app shows only this browser's simulated donations (localStorage, falling back to memory).

## Data and model provenance

- The model was trained in the project notebook on the PetFinder.my "AI Fur Good" Kaggle starter data (5-fold GroupKFold by RescuerID). It uses only fields a rescuer enters; descriptions and photos are not model inputs. Exported leaves aggregate at least 40 training profiles each.
- This repository contains no starter-data rows, descriptions or photos. Demo profiles are synthetic and labelled as such; avatars are generated SVGs.
- Abuse-detection data is synthetic. Its metrics show that the scoring logic works, not real-world detection rates.
- The app does not call, scrape or embed PetFinder.my. The widget demo runs on our own test page.

## Credits

Vite, Preact, TypeScript, Vitest, Playwright, esbuild and @vercel/blob (MIT or Apache-2.0). The model was trained with LightGBM, scikit-learn, pandas and NumPy. Data: PetFinder.my starter data via Kaggle.

## License

MIT, see [LICENSE](LICENSE). Model files derived from the competition data are subject to the competition's data terms.
