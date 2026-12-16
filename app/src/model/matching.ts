// Equity-capped matching allocation. Port of allocate(..., policy="PawRunway (caps + floor)") in the notebook:
// weight = remaining_goal x P(100+ days); no rescuer receives more than `cap` of the pool; animals likely adopted
// within 30 days (P > 0.5) share a `floor` of the pool so fast-adopting animals are not starved.

export interface AllocationInput {
  goal: number[];
  pLong: number[];
  pFast: number[];
  rescuer: string[];
  pool: number;
  cap: number;
  floor: number;
}

function sumWhere(xs: number[], mask: (i: number) => boolean): number {
  let s = 0;
  for (let i = 0; i < xs.length; i++) if (mask(i)) s += xs[i];
  return s;
}

export function allocate({ goal, pLong, pFast, rescuer, pool, cap, floor }: AllocationInput): number[] {
  const n = goal.length;
  const w = goal.map((g, i) => g * pLong[i]);
  const alloc = new Array<number>(n).fill(0);
  let budget = pool;
  const fast = pFast.map((p) => p > 0.5);
  const fastGoal = sumWhere(goal, (i) => fast[i]);
  if (fastGoal > 0) {
    for (let i = 0; i < n; i++) if (fast[i]) alloc[i] += Math.min((floor * pool * goal[i]) / fastGoal, goal[i]);
    budget -= alloc.reduce((a, b) => a + b, 0);
  }
  const rescuers = [...new Set(rescuer)];
  for (let iter = 0; iter < 50; iter++) {
    const room = goal.map((g, i) => g - alloc[i]);
    if (budget <= 1e-6 || room.reduce((a, b) => a + b, 0) <= 1e-6) break;
    const ww = w.map((v, i) => (room[i] > 0 ? v : 0));
    for (const r of rescuers) {
      if (sumWhere(alloc, (i) => rescuer[i] === r) >= cap * pool) for (let i = 0; i < n; i++) if (rescuer[i] === r) ww[i] = 0;
    }
    const wsum = ww.reduce((a, b) => a + b, 0);
    if (wsum === 0) break;
    const add = ww.map((v, i) => Math.min((budget * v) / wsum, room[i]));
    for (const r of rescuers) {
      const head = cap * pool - sumWhere(alloc, (i) => rescuer[i] === r);
      const addR = sumWhere(add, (i) => rescuer[i] === r);
      // addR > 0 guard: a capped rescuer has addR = 0 while float drift can make head slightly negative (0/0)
      if (addR > 0 && addR > head) {
        const scale = Math.max(head, 0) / addR;
        for (let i = 0; i < n; i++) if (rescuer[i] === r) add[i] *= scale;
      }
    }
    for (let i = 0; i < n; i++) alloc[i] += add[i];
    budget -= add.reduce((a, b) => a + b, 0);
  }
  return alloc;
}

/** Gini coefficient across animals (0 = perfectly equal). */
export function gini(xs: number[]): number {
  const x = [...xs].sort((a, b) => a - b);
  const n = x.length;
  const total = x.reduce((a, b) => a + b, 0);
  if (n === 0 || total === 0) return 0;
  let s = 0;
  for (let i = 0; i < n; i++) s += (2 * (i + 1) - n - 1) * x[i];
  return s / (n * total);
}
