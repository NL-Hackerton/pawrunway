// Care-runway goal. Must equal care_goal() in notebook/pawrunway.py:
//   exp_days = sum_k p_k * band_days[k]
//   care = min(exp_days, max_runway_days) * daily_care_rm[Type] * max(1, Quantity)
//   vet  = (unvaccinated, undewormed, unsterilised, treatment by Health) * max(1, Quantity)

import type { CostConfig, FeatureRecord } from './types';

export type VetItemKey = 'vaccination' | 'deworming' | 'sterilisation' | 'treatment';

export interface VetItem {
  key: VetItemKey;
  /** per-animal price */
  unitRm: number;
  /** price x animals */
  rm: number;
}

export interface Goal {
  probs: number[];
  /** probability of "100+ days" (band 4) */
  pLong: number;
  /** probability of adoption within 30 days (bands 0-2) */
  pFast: number;
  mostLikelyBand: number;
  expDays: number;
  /** expected days capped at max_runway_days */
  runwayDays: number;
  dailyRm: number;
  quantity: number;
  careRm: number;
  vetItems: VetItem[];
  vetRm: number;
  totalRm: number;
}

export function expectedDays(probs: number[], bandDays: number[]): number {
  let s = 0;
  for (let k = 0; k < probs.length; k++) s += probs[k] * bandDays[k];
  return s;
}

export function computeGoal(probs: number[], rec: FeatureRecord, cost: CostConfig): Goal {
  const sp = String(Math.trunc(rec.Type));
  const q = Math.max(1, Math.trunc(rec.Quantity));
  const expDays = expectedDays(probs, cost.band_days);
  const runwayDays = Math.min(expDays, cost.max_runway_days);
  const dailyRm = cost.daily_care_rm[sp] ?? 0;
  const careRm = runwayDays * dailyRm * q;
  const vetItems: VetItem[] = [];
  const add = (key: VetItemKey, unitRm: number) => {
    if (unitRm > 0) vetItems.push({ key, unitRm, rm: unitRm * q });
  };
  if (rec.Vaccinated !== 1) add('vaccination', cost.vaccination_rm);
  if (rec.Dewormed !== 1) add('deworming', cost.deworming_rm);
  if (rec.Sterilized !== 1) add('sterilisation', cost.sterilisation_rm[sp] ?? 0);
  add('treatment', cost.treatment_rm[String(Math.trunc(rec.Health))] ?? 0);
  const vetRm = vetItems.reduce((s, v) => s + v.rm, 0);
  let mostLikelyBand = 0;
  for (let k = 1; k < probs.length; k++) if (probs[k] > probs[mostLikelyBand]) mostLikelyBand = k;
  return {
    probs,
    pLong: probs[4],
    pFast: probs[0] + probs[1] + probs[2],
    mostLikelyBand,
    expDays,
    runwayDays,
    dailyRm,
    quantity: q,
    careRm,
    vetItems,
    vetRm,
    totalRm: careRm + vetRm,
  };
}

/** Whole-ringgit goal used for progress bars and the ledger. */
export function goalRm(g: Goal): number {
  return Math.round(g.totalRm);
}
