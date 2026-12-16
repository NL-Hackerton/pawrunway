// Dependency-free evaluator for the "pawrunway-gbm-v1" LightGBM export.
// Mirrors eval_tree / predict_json / saabas in notebook/pawrunway.py exactly
// (same traversal, same summation order) so results match within 1e-9.

import type { GbmModel, GbmTree } from './types';

export interface CompiledTree extends GbmTree {
  /** categorical left-sets per internal node (null for numeric nodes) */
  sets: (Set<number> | null)[];
}

export interface CompiledModel {
  numClass: number;
  featureNames: string[];
  trees: CompiledTree[];
}

const cache = new WeakMap<GbmModel, CompiledModel>();

export function compileModel(model: GbmModel): CompiledModel {
  const hit = cache.get(model);
  if (hit) return hit;
  const trees = model.trees.map((t): CompiledTree => {
    const sets: (Set<number> | null)[] = t.sf.map(() => null);
    for (const [k, codes] of Object.entries(t.cs)) sets[Number(k)] = new Set(codes);
    return { ...t, sets };
  });
  const compiled = { numClass: model.num_class, featureNames: model.feature_names, trees };
  cache.set(model, compiled);
  return compiled;
}

function goLeft(t: CompiledTree, i: number, v: number): boolean {
  if (t.dt[i] === 1) {
    // categorical: left iff value is a non-negative integer contained in the node's set
    return Number.isInteger(v) && v >= 0 && (t.sets[i]?.has(v) ?? false);
  }
  return v <= t.th[i];
}

export function evalTree(t: CompiledTree, x: ArrayLike<number>): number {
  if (t.sf.length === 0) return t.lv[0];
  let i = 0;
  for (;;) {
    const next = goLeft(t, i, x[t.sf[i]]) ? t.l[i] : t.r[i];
    if (next < 0) return t.lv[~next];
    i = next;
  }
}

/** Raw per-class scores (sum of leaf values of trees j with j % numClass === k). */
export function rawScores(m: CompiledModel, x: ArrayLike<number>): number[] {
  const raw = new Array<number>(m.numClass).fill(0);
  for (let j = 0; j < m.trees.length; j++) raw[j % m.numClass] += evalTree(m.trees[j], x);
  return raw;
}

export function softmax(raw: number[]): number[] {
  let max = -Infinity;
  for (const r of raw) if (r > max) max = r;
  const e = raw.map((r) => Math.exp(r - max));
  let sum = 0;
  for (const v of e) sum += v;
  return e.map((v) => v / sum);
}

export function predictProba(m: CompiledModel, x: ArrayLike<number>): number[] {
  return softmax(rawScores(m, x));
}

export interface Attribution {
  bias: number;
  /** contribution per feature index to the raw score of the class */
  contrib: number[];
}

/** Saabas path attribution for one class (default 4 = "100+ days"). */
export function saabas(m: CompiledModel, x: ArrayLike<number>, cls = 4): Attribution {
  const contrib = new Array<number>(m.featureNames.length).fill(0);
  let bias = 0;
  for (let j = 0; j < m.trees.length; j++) {
    const t = m.trees[j];
    if (j % m.numClass !== cls || t.sf.length === 0) continue;
    let i = 0;
    bias += t.iv[0];
    for (;;) {
      const next = goLeft(t, i, x[t.sf[i]]) ? t.l[i] : t.r[i];
      const val = next < 0 ? t.lv[~next] : t.iv[next];
      contrib[t.sf[i]] += val - t.iv[i];
      if (next < 0) break;
      i = next;
    }
  }
  return { bias, contrib };
}
