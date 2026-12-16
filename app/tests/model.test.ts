import { describe, expect, it } from 'vitest';
import { abuseFeatures, abuseReasons, scoreAbuse, type AbuseSignals } from '../src/model/abuse';
import { assess } from '../src/model/assess';
import { clampInt, countWords, defaultForm, formToRecord, sanitizeForm, toVector } from '../src/model/features';
import { computeGoal } from '../src/model/goal';
import { allocate, gini } from '../src/model/matching';
import { whatIfTips } from '../src/model/whatif';
import { gatewayFee, quote, recommendedMethod } from '../src/payments/fees';
import { parseHash } from '../src/router';
import { decodeCampaign, encodeCampaign, MAX_SHARE_LENGTH } from '../src/share';
import { abuse, meta, model, pets } from './helpers';

const rec = (over: Record<string, number>) => ({ ...formToRecord(defaultForm()), ...over });

describe('care goal formula (hand-computed)', () => {
  it('dog, certain long stay, fully vetted: 150 days x RM6 = RM900', () => {
    const g = computeGoal([0, 0, 0, 0, 1], rec({ Type: 1, Quantity: 1, Vaccinated: 1, Dewormed: 1, Sterilized: 1, Health: 1 }), meta.cost);
    expect(g.expDays).toBeCloseTo(150, 12);
    expect(g.careRm).toBeCloseTo(900, 9);
    expect(g.vetItems).toEqual([]);
    expect(g.totalRm).toBeCloseTo(900, 9);
  });

  it('two cats, uniform bands, all vet items: RM373.60 care + RM670 vet = RM1043.60', () => {
    const g = computeGoal(
      [0.2, 0.2, 0.2, 0.2, 0.2],
      rec({ Type: 2, Quantity: 2, Vaccinated: 2, Dewormed: 3, Sterilized: 2, Health: 2 }),
      meta.cost,
    );
    expect(g.expDays).toBeCloseTo(46.7, 9); // 0.2 * (0.5 + 4 + 19 + 60 + 150)
    expect(g.careRm).toBeCloseTo(373.6, 9); // 46.7 * 4 * 2
    expect(g.vetItems.map((v) => [v.key, v.rm])).toEqual([
      ['vaccination', 100],
      ['deworming', 30],
      ['sterilisation', 240],
      ['treatment', 300],
    ]);
    expect(g.totalRm).toBeCloseTo(1043.6, 9);
  });

  it('caps the runway at max_runway_days and treats quantity 0 as 1', () => {
    const cost = { ...meta.cost, band_days: [0.5, 4, 19, 60, 270] };
    const g = computeGoal([0, 0, 0, 0, 1], rec({ Type: 1, Quantity: 0, Vaccinated: 1, Dewormed: 1, Sterilized: 2, Health: 3 }), cost);
    expect(g.expDays).toBe(270);
    expect(g.runwayDays).toBe(180);
    expect(g.careRm).toBe(1080); // 180 * 6 * 1
    expect(g.vetRm).toBe(780); // sterilisation dog 180 + serious injury 600
    expect(g.totalRm).toBe(1860);
  });
});

describe('feature mapping', () => {
  it('orders the vector by meta.features', () => {
    const r = formToRecord({ ...defaultForm(), Age: 7, description: 'a b c' });
    const x = toVector(r, meta.features);
    expect(x).toHaveLength(21);
    expect(x[meta.features.indexOf('Age')]).toBe(7);
    expect(x[meta.features.indexOf('desc_words')]).toBe(3);
  });

  it('throws when a feature is missing', () => {
    expect(() => toVector({ Type: 1 }, meta.features)).toThrow(/missing feature/);
  });

  it('counts words like Python str.split()', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   \n\t ')).toBe(0);
    expect(countWords('Kucing comel ini sangat manja dan suka bermain')).toBe(8);
    expect(countWords('  two\u00a0words  ')).toBe(2);
    expect(countWords('这只猫很可爱')).toBe(1);
  });

  it('clamps and rejects non-numeric input', () => {
    expect(clampInt('300', 0, 255, 12)).toBe(255);
    expect(clampInt('-5', 0, 255, 12)).toBe(0);
    expect(clampInt('abc', 0, 255, 12)).toBe(12);
    expect(clampInt('', 1, 20, 1)).toBe(1);
    expect(clampInt('2.6', 0, 30, 0)).toBe(3);
    expect(clampInt(Number.NaN, 0, 30, 4)).toBe(4);
  });

  it('sanitizes untrusted shared profiles', () => {
    const f = sanitizeForm({ Age: 9999, Quantity: -3, Fee: '50', Type: 7, Gender: 'x', Color1: 99, PhotoAmt: 'many', name: 42 });
    expect(f.Age).toBe(255);
    expect(f.Quantity).toBe(1);
    expect(f.Fee).toBe(50);
    expect(f.Type).toBe(1);
    expect(f.Gender).toBe(1);
    expect(f.Color1).toBe(1);
    expect(f.PhotoAmt).toBe(defaultForm().PhotoAmt);
    expect(f.name).toBe('');
  });

  it('round-trips a campaign through a share link and rejects damaged links', () => {
    const c = { id: 'c-abc123', form: { ...defaultForm(), name: 'Kiki', description: 'Kucing comel 很可爱' }, createdAt: Date.UTC(2026, 5, 1) };
    const enc = encodeCampaign(c);
    expect(enc).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeCampaign(enc)).toEqual(c);
    expect(decodeCampaign('not-a-link')).toBeNull();
    expect(decodeCampaign(enc.slice(0, -6))).toBeNull();
    expect(decodeCampaign('A'.repeat(MAX_SHARE_LENGTH + 4))).toBeNull();
    // publication time is clamped to [2026-01-01, now]
    expect(decodeCampaign(encodeCampaign({ ...c, createdAt: 1 }))?.createdAt).toBe(Date.UTC(2026, 0, 1));
    expect(decodeCampaign(encodeCampaign({ ...c, createdAt: Date.now() + 1e10 }))!.createdAt).toBeLessThanOrEqual(Date.now());
  });

  it('routes malformed percent-encoding to not found', () => {
    expect(parseHash('#/pet/%E0%A4%A')).toEqual({ name: 'notFound' });
    expect(parseHash('#/pet/demo-004')).toEqual({ name: 'pet', id: 'demo-004' });
  });
});

describe('predictions on boundary inputs', () => {
  it.each([
    ['Age 0', { Age: 0 }],
    ['Age 255', { Age: 255 }],
    ['no photos', { PhotoAmt: 0 }],
    ['fee 3000', { Fee: 3000 }],
    ['quantity 20', { Quantity: 20 }],
    ['unknown breed code', { Breed1: 9999 }],
    ['empty description', { desc_words: 0 }],
  ])('%s gives a valid distribution and finite goal', (_name, over) => {
    const a = assess(model, meta, rec(over));
    expect(a.goal.probs.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
    expect(Number.isFinite(a.goal.totalRm)).toBe(true);
    expect(a.factors.length).toBeLessThanOrEqual(3);
  });

  it('what-if tips only ever lower P(100+ days)', () => {
    for (const p of pets) {
      for (const tip of whatIfTips(model, meta, p.features)) expect(tip.deltaPp).toBeLessThan(0);
    }
  });
});

describe('abuse scoring', () => {
  const base: AbuseSignals = {
    attempts_10m_ip: 1,
    cards_1h_device: 1,
    amount: 50,
    decline_ratio_1h: 0,
    dwell_s: 60,
    new_device: true,
    method_card: false,
  };

  it('matches the logistic formula', () => {
    const x = abuseFeatures(base, 5);
    const z = abuse.intercept + x.reduce((s, v, i) => s + (abuse.coef[i] * (v - abuse.mean[i])) / abuse.std[i], 0);
    expect(scoreAbuse(abuse, base).score).toBeCloseTo(1 / (1 + Math.exp(-z)), 12);
  });

  it('allows an ordinary donation', () => {
    const r = scoreAbuse(abuse, base);
    expect(r.decision).toBe('allow');
    expect(abuseReasons(abuse, base, r)[0]).toMatch(/Low risk/);
  });

  it('blocks more than 5 attempts per IP in 10 minutes by rule', () => {
    const s = { ...base, attempts_10m_ip: 6 };
    const r = scoreAbuse(abuse, s);
    expect(r.decision).toBe('block');
    expect(r.ruleHits).toContain('attempts');
    expect(abuseReasons(abuse, s, r).join(' ')).toMatch(/6 payment attempts/);
  });

  it('blocks more than 3 cards per device in 1 hour by rule', () => {
    const r = scoreAbuse(abuse, { ...base, cards_1h_device: 4, method_card: true });
    expect(r.decision).toBe('block');
    expect(r.ruleHits).toEqual(['cards']);
  });

  it('blocks a card-testing pattern by score alone', () => {
    const s = { ...base, attempts_10m_ip: 5, cards_1h_device: 3, amount: 5, decline_ratio_1h: 0.8, dwell_s: 2, method_card: true };
    const r = scoreAbuse(abuse, s);
    expect(r.ruleHits).toEqual([]);
    expect(r.score).toBeGreaterThanOrEqual(abuse.block_threshold);
    expect(r.decision).toBe('block');
  });
});

describe('fees and routing', () => {
  it('prices each method from meta.fees', () => {
    expect(gatewayFee(50, 'ewallet', meta.fees)).toBe(0.75);
    expect(gatewayFee(50, 'duitnow', meta.fees)).toBe(0.75);
    expect(gatewayFee(200, 'fpx', meta.fees)).toBe(1.25);
    expect(gatewayFee(50, 'card', meta.fees)).toBe(2.5);
    expect(quote(25, 'card', meta.fees).netRm).toBe(23.25);
  });

  it('routes small gifts to wallets and large gifts to FPX', () => {
    expect(recommendedMethod(99, meta.fees)).toBe('ewallet');
    expect(recommendedMethod(100, meta.fees)).toBe('fpx');
  });
});

describe('equity-capped matching', () => {
  it('respects the pool, per-animal goals, the rescuer cap and the fast floor', () => {
    const n = 40;
    const goal = Array.from({ length: n }, (_, i) => 200 + 37 * i);
    const pLong = Array.from({ length: n }, (_, i) => (i % 10) / 10 + 0.05);
    const pFast = pLong.map((p) => 1 - p - 0.1);
    const rescuer = Array.from({ length: n }, (_, i) => (i < 20 ? 'big' : `r${i % 5}`));
    const pool = 3000;
    const a = allocate({ goal, pLong, pFast, rescuer, pool, cap: 0.25, floor: 0.15 });
    const total = a.reduce((s, v) => s + v, 0);
    expect(total).toBeLessThanOrEqual(pool + 1e-6);
    a.forEach((v, i) => expect(v).toBeLessThanOrEqual(goal[i] + 1e-9));
    const big = a.filter((_, i) => rescuer[i] === 'big').reduce((s, v) => s + v, 0);
    expect(big).toBeLessThanOrEqual(0.25 * pool + 1e-6);
    const fast = a.filter((_, i) => pFast[i] > 0.5).reduce((s, v) => s + v, 0);
    expect(fast).toBeGreaterThanOrEqual(0.15 * pool - 1e-6);
  });

  it('stays finite when a rescuer reaches the cap exactly (demo pets)', () => {
    const xs = pets.map((p) => ({ p, a: assess(model, meta, p.features) }));
    const goal = xs.map(({ p, a }) => Math.max(0, Math.round(a.goal.totalRm) - p.raised_rm));
    const pool = 3000;
    const a = allocate({
      goal,
      pLong: xs.map((x) => x.a.goal.pLong),
      pFast: xs.map((x) => x.a.goal.pFast),
      rescuer: xs.map((x) => x.p.rescuer),
      pool,
      cap: meta.matching.rescuer_cap,
      floor: meta.matching.fast_floor,
    });
    expect(a.every(Number.isFinite)).toBe(true);
    expect(a.reduce((s, v) => s + v, 0)).toBeLessThanOrEqual(pool + 1e-6);
    expect(a.filter((v) => v > 1).length).toBeGreaterThan(0);
  });

  it('computes Gini', () => {
    expect(gini([1, 1, 1, 1])).toBe(0);
    expect(gini([0, 0, 0, 4])).toBeCloseTo(0.75, 12);
  });
});
