// Profile improvement tips: candidate edits re-scored with the same model.
// Same candidate set as the notebook's what-if table. A tip is shown only when it lowers P(100+ days)
// for this profile. These are associations in historical data, not causal effects.

import type { CompiledModel } from './gbm';
import { predictRecord } from './assess';
import { computeGoal, goalRm } from './goal';
import type { FeatureRecord, Meta } from './types';

export type TipKey = 'photos' | 'video' | 'fee' | 'description' | 'vaccinated';

interface Candidate {
  key: TipKey;
  apply: (r: FeatureRecord) => FeatureRecord;
}

export const CANDIDATES: Candidate[] = [
  { key: 'photos', apply: (r) => ({ ...r, PhotoAmt: Math.max(r.PhotoAmt, 5) }) },
  { key: 'video', apply: (r) => ({ ...r, VideoAmt: Math.max(r.VideoAmt, 1) }) },
  { key: 'fee', apply: (r) => ({ ...r, Fee: 0 }) },
  { key: 'description', apply: (r) => ({ ...r, desc_words: Math.max(r.desc_words, 60) }) },
  { key: 'vaccinated', apply: (r) => ({ ...r, Vaccinated: 1, Dewormed: 1 }) },
];

export interface Tip {
  key: TipKey;
  /** change in P(100+ days), percentage points (negative = lower risk) */
  deltaPp: number;
  /** change in goal, RM (whole ringgit) */
  deltaGoalRm: number;
  newPLong: number;
}

export function whatIfTips(m: CompiledModel, meta: Meta, rec: FeatureRecord): Tip[] {
  const baseProbs = predictRecord(m, meta, rec);
  const baseGoal = goalRm(computeGoal(baseProbs, rec, meta.cost));
  const tips: Tip[] = [];
  for (const c of CANDIDATES) {
    const edited = c.apply(rec);
    if (!Object.keys(rec).some((k) => rec[k] !== edited[k])) continue;
    const p = predictRecord(m, meta, edited);
    const delta = p[4] - baseProbs[4];
    if (delta >= 0) continue;
    tips.push({
      key: c.key,
      deltaPp: delta * 100,
      deltaGoalRm: goalRm(computeGoal(p, edited, meta.cost)) - baseGoal,
      newPLong: p[4],
    });
  }
  return tips.sort((a, b) => a.deltaPp - b.deltaPp);
}
