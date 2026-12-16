# PawRunway

Fund the wait, not just the button. PawRunway predicts how long a rescue animal is likely to wait for adoption, turns that wait into a care-cost fundraising goal, and routes donor and sponsor money toward animals that will wait longest, with equity caps so small rescuers are not left out.

Entry for the Kaggle hackathon [PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good).

- **Live demo:** https://pawrunway.vercel.app (synthetic profiles, simulated payments)
- **Notebook:** `notebook/pawrunway.ipynb` (also attached to the Kaggle Writeup). It trains the model, validates it with rescuer-grouped cross-validation, and exports every file the app reads.
- **App:** `app/` (Vite + Preact + TypeScript, in-browser model inference, one serverless checkout function). See `app/README.md`.

## How it fits together

```
notebook/pawrunway.py ──(train, validate, export)──> app/public/model/*.json, app/public/data/*.json
                                                          │
app/src/model/gbm.ts  ── evaluates the same tree JSON in the browser (parity ≤ 1e-9, tested)
app/server/checkout.ts ── simulated checkout: validation, rate limits, abuse risk score
app/src/widget.ts     ── embeddable <script> widget for partner pet pages
```

## Reproduce

```bash
pip install -r requirements.txt          # lightgbm, scikit-learn, pandas, numpy, matplotlib, jupytext, nbconvert
# place the competition data under data/raw/ (petfinder-adoption-prediction/, petfinder-pawpularity-score/)
PAWRUNWAY_OUT=$PWD/app/public jupyter nbconvert --to notebook --execute notebook/pawrunway.ipynb --output out.ipynb
cd app && npm install && npm test && npm run build && npm run e2e
```

## Data and rules

- The model is trained on the PetFinder.my starter data provided with the competition. That data may not be redistributed, so this repository contains **no raw rows, descriptions or photos**. The demo shows synthetic profiles generated from per-field marginal distributions.
- Exported tree leaves each aggregate at least 20 training profiles; trained models derived from the starter data are shared under the competition's data/model exception.
- PawRunway never calls, scrapes or embeds the live PetFinder.my website or app. The widget is demonstrated on our own test page.
- All payments are simulated. No money moves.

## License

Code: MIT (see `LICENSE`). Write-up and documentation: CC BY 4.0.
