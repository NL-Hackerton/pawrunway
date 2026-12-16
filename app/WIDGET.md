# PawRunway embed widget

One script tag adds a compact care-funding card (goal, progress, P(100+ days), "Sponsor on PawRunway" link) to any page. The widget is a dependency-free IIFE (`dist/widget.js`, about 3.5 KB gzip). It loads the model from its own origin and runs the prediction in the visitor's browser; it sends nothing about the host page anywhere.

## Embed contract

Use exactly one of `data-pet` or `data-profile`:

```html
<!-- a listing known to the PawRunway deployment (in this demo: the synthetic profiles demo-001 … demo-036) -->
<script src="https://<pawrunway-host>/widget.js" data-pet="demo-004"></script>

<!-- an inline profile; the "Add a pet" page generates this tag when a campaign is published -->
<script src="https://<pawrunway-host>/widget.js"
        data-profile='{"name":"Kiki","Type":2,"Age":3,"Breed1":266,"Gender":2,"Color1":5,"Vaccinated":2,"Dewormed":1,"Sterilized":2,"Health":1,"Quantity":1,"Fee":0,"State":41326,"PhotoAmt":4,"VideoAmt":0,"description":"…","rescuer_listings":3}'></script>
```

`data-profile` is a JSON object with the "Add a pet" form fields:

| Field | Meaning | Range / codes |
|---|---|---|
| `name` | display name | up to 60 characters |
| `Type` | species | 1 dog, 2 cat |
| `Age` | months | 0–255 |
| `Breed1`, `Breed2` | breed IDs from `meta.json` labels | `Breed2` 0 = none |
| `Gender` | | 1 male, 2 female, 3 mixed group |
| `Color1`, `Color2`, `Color3` | colour IDs 1–7 | `Color2`/`Color3` 0 = none |
| `MaturitySize` | | 1 small … 4 extra large |
| `FurLength` | | 1 short, 2 medium, 3 long |
| `Vaccinated`, `Dewormed`, `Sterilized` | | 1 yes, 2 no, 3 not sure |
| `Health` | | 1 healthy, 2 minor injury, 3 serious injury |
| `Quantity` | animals in the listing | 1–20 |
| `Fee` | adoption fee, RM | 0–3000 |
| `State` | state ID from `meta.json` labels | |
| `PhotoAmt`, `VideoAmt` | | 0–30, 0–8 |
| `description` | any language; only the word count is used | |
| `rescuer_listings` | animals this rescuer has listed (production: platform count) | 1–1000 |
| `raised_rm` (optional) | amount already raised, RM | ≥ 0 |
| `id` (optional) | campaign id `c-…` used in the link | |

Missing or out-of-range values are replaced by defaults or clamped, exactly as in the app. The card links to `#/pet/<id>` for `data-pet` and to a self-contained campaign link `#/c/<data>` for `data-profile`.

## Behaviour

- The card is rendered right after the script tag inside a shadow root, so host styles do not leak in or out.
- Several widget tags on one page are supported; model files are fetched once.
- If the model cannot be loaded, the card shows "PawRunway: prediction unavailable." and the host page is unaffected.
- Cross-origin hosts need `Access-Control-Allow-Origin` on `/model/*` and `/data/*`; `vercel.json` sets it.

## Demo page

`widget-demo.html` is a mock partner listing, clearly labelled "Test page — not PetFinder.my", with one `data-pet` and one `data-profile` widget. It uses synthetic data only. Run `npm run build && npm run preview` and open `/widget-demo.html` (the widget script exists only in the production build, not in `npm run dev`).
