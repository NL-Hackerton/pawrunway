// PawRunway embed widget (built to dist/widget.js as a dependency-free IIFE).
//
//   <script src="https://<host>/widget.js" data-pet="demo-004"></script>
//   <script src="https://<host>/widget.js" data-profile='{"name":"Kiki","Type":2,"Age":3,...}'></script>
//
// Renders a compact card (goal, progress, P(100+ days), link) right after the script tag, inside a shadow root.
// It loads the model from the widget's own origin and runs the prediction in the visitor's browser.

import { compileModel, predictProba, type CompiledModel } from './model/gbm';
import { formToRecord, sanitizeForm, toVector } from './model/features';
import { computeGoal, goalRm } from './model/goal';
import type { DemoPet, FeatureRecord, GbmModel, Meta } from './model/types';
import { encodeCampaign, MAX_SHARE_LENGTH } from './share';

const MAX_RAISED_RM = 1_000_000;

interface Card {
  name: string;
  record: FeatureRecord;
  raised: number;
  href: string;
}

const CSS = `
:host{all:initial;display:block;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f2328;max-width:360px}
.card{border:1px solid #d0c8bb;border-radius:12px;padding:14px 16px;background:#fffdf9}
h3{margin:0 0 4px;font-size:17px}
.muted{color:#57606a;font-size:13px}
.bar{height:10px;border-radius:5px;background:#ece5d8;overflow:hidden;margin:8px 0 4px}
.fill{height:100%;background:#1a7f5a}
.row{display:flex;justify-content:space-between;gap:8px;margin-top:6px}
.risk{font-weight:600;color:#9a3412}
a.btn{display:inline-block;margin-top:10px;padding:8px 14px;border-radius:8px;background:#14532d;color:#fff;text-decoration:none;font-weight:600}
a.btn:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
.tag{font-size:12px;color:#57606a;margin-top:8px}
`;

const cache = new Map<string, Promise<unknown>>();
function getJson<T>(url: string): Promise<T> {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    });
    // a failed load must not stay cached, so a later widget on the page can retry
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p as Promise<T>;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

async function resolveCard(script: HTMLScriptElement, base: string): Promise<Card> {
  const petId = script.dataset.pet;
  if (petId) {
    const pets = await getJson<DemoPet[]>(`${base}data/demo_pets.json`);
    const pet = pets.find((p) => p.id === petId);
    if (!pet) throw new Error(`unknown pet ${petId}`);
    return { name: pet.name, record: pet.features, raised: pet.raised_rm, href: `${base}#/pet/${encodeURIComponent(pet.id)}` };
  }
  const text = script.dataset.profile ?? 'null';
  if (text.length > MAX_SHARE_LENGTH) throw new Error('data-profile is too long');
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== 'object' || raw === null) throw new Error('data-pet or data-profile is required');
  const form = sanitizeForm(raw);
  const raised =
    'raised_rm' in raw && typeof raw.raised_rm === 'number' && Number.isFinite(raw.raised_rm)
      ? Math.min(MAX_RAISED_RM, Math.max(0, raw.raised_rm))
      : 0;
  const id = 'id' in raw && typeof raw.id === 'string' && /^c-[a-z0-9]{4,40}$/.test(raw.id) ? raw.id : 'c-embed';
  return {
    name: form.name || 'This animal',
    record: formToRecord(form),
    raised,
    href: `${base}#/c/${encodeCampaign({ id, form, createdAt: Date.now() })}`,
  };
}

async function mount(script: HTMLScriptElement): Promise<void> {
  script.dataset.pawrunwayMounted = '1';
  const base = new URL('.', script.src).href;
  const host = el('div');
  host.className = 'pawrunway-widget';
  script.after(host);
  const root = host.attachShadow({ mode: 'open' });
  const style = el('style');
  style.textContent = CSS;
  const card = el('div', 'card');
  card.setAttribute('role', 'region');
  card.setAttribute('aria-label', 'PawRunway care funding');
  card.append(el('p', 'muted', 'Loading prediction…'));
  root.append(style, card);
  try {
    const [model, meta] = await Promise.all([
      getJson<GbmModel>(`${base}model/stay_model.json`),
      getJson<Meta>(`${base}model/meta.json`),
    ]);
    const m: CompiledModel = compileModel(model);
    const c = await resolveCard(script, base);
    const probs = predictProba(m, toVector(c.record, meta.features));
    const g = computeGoal(probs, c.record, meta.cost);
    const goal = goalRm(g);
    const pct = goal > 0 ? Math.min(100, (c.raised / goal) * 100) : 0;
    card.replaceChildren();
    card.append(el('h3', '', `Help fund ${c.name}'s care`));
    card.append(el('div', 'muted', `Likely wait: ${meta.cost.band_labels[g.mostLikelyBand]} · expected ${g.expDays.toFixed(0)} days`));
    const bar = el('div', 'bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(goal));
    bar.setAttribute('aria-valuenow', String(Math.min(goal, Math.round(c.raised))));
    bar.setAttribute('aria-label', 'Raised towards care goal');
    const fill = el('div', 'fill');
    fill.style.width = `${pct}%`;
    bar.append(fill);
    card.append(bar);
    const row = el('div', 'row');
    row.append(el('span', '', `RM${Math.round(c.raised)} of RM${goal}`), el('span', 'risk', `P(100+ days) ${(g.pLong * 100).toFixed(0)}%`));
    card.append(row);
    const a = el('a', 'btn', 'Sponsor on PawRunway');
    a.href = c.href;
    a.target = '_blank';
    a.rel = 'noopener';
    card.append(a);
    card.append(el('p', 'tag', 'Synthetic demo · simulated payments · prediction runs in your browser'));
  } catch {
    card.replaceChildren(el('p', 'muted', 'PawRunway: prediction unavailable.'));
  }
}

function init(): void {
  const scripts = document.querySelectorAll<HTMLScriptElement>('script[src*="widget.js"]');
  for (const s of scripts) if (!s.dataset.pawrunwayMounted && (s.dataset.pet || s.dataset.profile)) void mount(s);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
