// One call that turns a feature record into everything the UI shows: probabilities, goal, top factors.

import { predictProba, saabas, type CompiledModel } from './gbm';
import { toVector } from './features';
import { computeGoal, type Goal } from './goal';
import type { FeatureRecord, Meta } from './types';

export interface Factor {
  feature: string;
  value: number;
  /** contribution to the raw "100+ days" score; > 0 raises long-stay risk */
  contrib: number;
}

export interface Assessment {
  record: FeatureRecord;
  goal: Goal;
  factors: Factor[];
}

export function predictRecord(m: CompiledModel, meta: Meta, rec: FeatureRecord): number[] {
  return predictProba(m, toVector(rec, meta.features));
}

export function assess(m: CompiledModel, meta: Meta, rec: FeatureRecord, topK = 3): Assessment {
  const x = toVector(rec, meta.features);
  const probs = predictProba(m, x);
  const { contrib } = saabas(m, x, 4);
  const factors = contrib
    .map((c, i) => ({ feature: m.featureNames[i], value: x[i], contrib: c }))
    .filter((f) => Math.abs(f.contrib) > 1e-9)
    .sort((a, b) => Math.abs(b.contrib) - Math.abs(a.contrib))
    .slice(0, topK);
  return { record: rec, goal: computeGoal(probs, rec, meta.cost), factors };
}
