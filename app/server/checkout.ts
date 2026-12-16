// Simulated checkout (Vercel Node serverless function). No money moves: there is no payment gateway call.
// Contract: PLAN.md AD-4.
//
// POST /api/checkout {petId, amount, currency:'MYR', method, recurring, scenario, client:{fingerprint, elapsedMs},
//                     cardToken?, matchRm?}
//   -> {status: 'approved'|'declined'|'blocked', receiptId, risk:{score, reasons[]}, fees:{gateway_rm, net_rm, route},
//       matched_rm, shared, ledger_ts?}
// Approved donations are also written to the shared simulated ledger (server/ledger.ts); if that write fails or
// times out the payment still succeeds with shared:false.
// GET  /api/checkout -> {ok:true, version}
//
// Demo limitation: the rate counters below live in this function instance's memory, so they reset on cold start
// and are not shared across instances (weak against distributed attacks). Production would keep them in a shared
// store (Cloudflare Durable Object or Redis) and add a Turnstile challenge before the payment step.

import abuseJson from '../public/model/abuse_model.json';
import metaJson from '../public/model/meta.json';
import { abuseReasons, scoreAbuse, type AbuseSignals } from '../src/model/abuse';
import type { AbuseModel, FeeConfig } from '../src/model/types';
import { isMethod, quote, type PaymentMethod } from '../src/payments/fees';
import { clientIp, readBody, send, type Handler } from './http';
import { getAggregate, SHARED_PET_ID, writeRecord } from './ledger';
import { MAX_MATCH_PER_GIFT_RM } from '../src/config';

export const API_VERSION = 'pawrunway-checkout-1';

// The bundled JSON is the notebook's export; its inferred literal type is narrowed to the declared contract.
const ABUSE: AbuseModel = abuseJson;
const FEES: FeeConfig = metaJson.fees;

const MIN_AMOUNT = 5;
const MAX_AMOUNT = 5000;
const TEN_MIN = 10 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;
const MAX_KEYS = 10_000;
const PET_ID = /^[a-z0-9][a-z0-9-]{2,63}$/i;
const TOKEN = /^[A-Za-z0-9_-]{6,128}$/;
const MAX_ELAPSED_MS = 3_600_000;
// 'attack-demo' is the UI's card-testing burst: scored and rate-limited like any attempt, but counted under
// separate keys so the demo cannot block the visitor's own later donations.
const SCENARIOS = ['auto', 'success', 'declined', 'attack-demo'] as const;
type Scenario = (typeof SCENARIOS)[number];

export interface CheckoutInput {
  petId: string;
  amount: number;
  currency: 'MYR';
  method: PaymentMethod;
  recurring: boolean;
  scenario: Scenario;
  client: { fingerprint: string; elapsedMs: number };
  cardToken?: string;
  /** 1:1 match claimed by the client's pool logic; the server clamps it */
  matchRm: number;
}

export interface CheckoutResponse {
  status: 'approved' | 'declined' | 'blocked';
  receiptId: string;
  review: boolean;
  risk: { score: number; reasons: string[] };
  fees: { gateway_rm: number; net_rm: number; route: PaymentMethod };
  /** match accepted by the server (0 unless approved) */
  matched_rm: number;
  /** true when the donation was written to the shared ledger */
  shared: boolean;
  /** ledger timestamp of the shared record */
  ledger_ts?: number;
  synthetic: true;
}

export type Validation = { ok: true; value: CheckoutInput } | { ok: false; message: string };

export function validate(body: unknown): Validation {
  if (typeof body !== 'object' || body === null) return { ok: false, message: 'Body must be a JSON object.' };
  const b = body as Record<string, unknown>;
  if (typeof b.petId !== 'string' || !PET_ID.test(b.petId)) return { ok: false, message: 'petId is missing or malformed.' };
  if (typeof b.amount !== 'number' || !Number.isInteger(b.amount) || b.amount < MIN_AMOUNT || b.amount > MAX_AMOUNT)
    return { ok: false, message: `amount must be a whole number of ringgit between ${MIN_AMOUNT} and ${MAX_AMOUNT}.` };
  if (b.currency !== 'MYR') return { ok: false, message: "currency must be 'MYR'." };
  if (!isMethod(b.method)) return { ok: false, message: "method must be one of 'fpx', 'duitnow', 'ewallet', 'card'." };
  if (b.recurring !== undefined && typeof b.recurring !== 'boolean') return { ok: false, message: 'recurring must be a boolean.' };
  const scenario = b.scenario ?? 'auto';
  if (!SCENARIOS.includes(scenario as Scenario))
    return { ok: false, message: "scenario must be 'auto', 'success', 'declined' or 'attack-demo'." };
  const c = b.client as Record<string, unknown> | undefined;
  if (typeof c !== 'object' || c === null || typeof c.fingerprint !== 'string' || !TOKEN.test(c.fingerprint))
    return { ok: false, message: 'client.fingerprint is missing or malformed.' };
  if (typeof c.elapsedMs !== 'number' || !Number.isFinite(c.elapsedMs) || c.elapsedMs < 0 || c.elapsedMs > MAX_ELAPSED_MS)
    return { ok: false, message: `client.elapsedMs must be a number from 0 to ${MAX_ELAPSED_MS}.` };
  if (b.method === 'card' && b.cardToken === undefined) return { ok: false, message: 'cardToken is required for card payments.' };
  if (b.cardToken !== undefined && (typeof b.cardToken !== 'string' || !TOKEN.test(b.cardToken)))
    return { ok: false, message: 'cardToken is malformed.' };
  if (b.matchRm !== undefined && (typeof b.matchRm !== 'number' || !Number.isInteger(b.matchRm) || b.matchRm < 0))
    return { ok: false, message: 'matchRm must be a non-negative whole number.' };
  return {
    ok: true,
    value: {
      petId: b.petId,
      amount: b.amount,
      currency: 'MYR',
      method: b.method,
      recurring: b.recurring === true,
      scenario: scenario as Scenario,
      client: { fingerprint: c.fingerprint, elapsedMs: c.elapsedMs },
      cardToken: b.cardToken as string | undefined,
      matchRm: (b.matchRm as number | undefined) ?? 0,
    },
  };
}

interface Attempt {
  t: number;
  declined: boolean;
}

/** Set a key as most recently used (delete first so Map order is recency order), then bound the map size. */
function touch<K, V>(m: Map<K, V>, key: K, value: V): void {
  m.delete(key);
  m.set(key, value);
  // bound memory: drop the least recently used keys when the map grows too large
  while (m.size > MAX_KEYS) m.delete(m.keys().next().value as K);
}

/** Rate-limit key for an IP; the attack demo gets its own bucket. */
function ipKey(ip: string, input: CheckoutInput): string {
  return input.scenario === 'attack-demo' ? `${ip}|attack-demo` : ip;
}

/** Approved gifts allowed per network (IP) and per device in 10 minutes; protects the shared ledger and pool. */
export const MAX_GIFTS_10M = 10;
/** Total match one network (IP) can draw from the pool in 24 hours (RM). */
export const MAX_MATCH_PER_IP_DAY_RM = 200;
const ONE_DAY = 24 * ONE_HOUR;

interface MatchDraw {
  t: number;
  rm: number;
}

/**
 * Per-instance sliding-window counters (demo limitation: not shared across instances).
 * The per-IP attempt window counts only risky attempts (card payments, declines, blocks), so many honest wallet/FPX
 * donors behind one shared NAT address do not trip the 5-per-10-minutes rule. The current attempt always counts as one.
 * Approved gifts are separately capped per IP and per device, and matched funds per IP per day.
 */
export class RateState {
  private ipAttempts = new Map<string, number[]>();
  private deviceAttempts = new Map<string, Attempt[]>();
  private deviceCards = new Map<string, Map<string, number>>();
  /** approval timestamps keyed by `ip:<ipKey>` and `fp:<fingerprint>` */
  private approvals = new Map<string, number[]>();
  private matchDraws = new Map<string, MatchDraw[]>();

  private recentApprovals(key: string, now: number): number[] {
    return (this.approvals.get(key) ?? []).filter((t) => now - t < TEN_MIN);
  }

  /** True when this network or device already has MAX_GIFTS_10M approved gifts in the last 10 minutes. */
  giftLimitReached(ip: string, input: CheckoutInput, now: number): boolean {
    return (
      this.recentApprovals(`ip:${ipKey(ip, input)}`, now).length >= MAX_GIFTS_10M ||
      this.recentApprovals(`fp:${input.client.fingerprint}`, now).length >= MAX_GIFTS_10M
    );
  }

  /** Match this network may still draw today (RM). */
  matchRoom(ip: string, input: CheckoutInput, now: number): number {
    const used = (this.matchDraws.get(ipKey(ip, input)) ?? []).filter((d) => now - d.t < ONE_DAY).reduce((s, d) => s + d.rm, 0);
    return Math.max(0, MAX_MATCH_PER_IP_DAY_RM - used);
  }

  recordMatch(ip: string, input: CheckoutInput, now: number, rm: number): void {
    if (rm <= 0) return;
    const key = ipKey(ip, input);
    const draws = (this.matchDraws.get(key) ?? []).filter((d) => now - d.t < ONE_DAY);
    draws.push({ t: now, rm });
    touch(this.matchDraws, key, draws);
  }

  /** Signals for the current attempt (the attempt itself is counted). */
  signals(ip: string, input: CheckoutInput, now: number): AbuseSignals {
    const ipList = (this.ipAttempts.get(ipKey(ip, input)) ?? []).filter((t) => now - t < TEN_MIN);

    const fp = input.client.fingerprint;
    const dev = (this.deviceAttempts.get(fp) ?? []).filter((a) => now - a.t < ONE_HOUR);
    const declineRatio = dev.length ? dev.filter((a) => a.declined).length / dev.length : 0;
    const newDevice = dev.length === 0;

    const cards = this.deviceCards.get(fp) ?? new Map<string, number>();
    for (const [tok, t] of cards) if (now - t >= ONE_HOUR) cards.delete(tok);
    if (input.method === 'card' && input.cardToken) {
      cards.delete(input.cardToken);
      cards.set(input.cardToken, now);
    }
    touch(this.deviceCards, fp, cards);

    return {
      attempts_10m_ip: ipList.length + 1,
      cards_1h_device: Math.max(1, cards.size),
      amount: input.amount,
      decline_ratio_1h: declineRatio,
      dwell_s: input.client.elapsedMs / 1000,
      new_device: newDevice,
      method_card: input.method === 'card',
    };
  }

  record(ip: string, input: CheckoutInput, now: number, status: CheckoutResponse['status']): void {
    const fp = input.client.fingerprint;
    const dev = (this.deviceAttempts.get(fp) ?? []).filter((a) => now - a.t < ONE_HOUR);
    dev.push({ t: now, declined: status === 'declined' });
    touch(this.deviceAttempts, fp, dev);
    if (status === 'approved') {
      for (const key of [`ip:${ipKey(ip, input)}`, `fp:${fp}`]) {
        const list = this.recentApprovals(key, now);
        list.push(now);
        touch(this.approvals, key, list);
      }
    }
    if (input.method === 'card' || status !== 'approved') {
      const key = ipKey(ip, input);
      const ipList = (this.ipAttempts.get(key) ?? []).filter((t) => now - t < TEN_MIN);
      ipList.push(now);
      touch(this.ipAttempts, key, ipList);
    }
  }
}

function receiptId(): string {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return 'SIM-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Pure checkout decision. The risk check always runs: 'success', 'auto' and 'attack-demo' all mean "no simulated
 * bank decline", so a client flag can never bypass abuse protection. 'declined' simulates a bank decline (counts
 * toward the device's decline ratio).
 * For approved gifts to shareable pets, the match is clamped to [0, amount] and to the shared pool balance, then the
 * record is written to the shared ledger (no IP, fingerprint or card token is stored).
 */
export async function processCheckout(state: RateState, ip: string, input: CheckoutInput, now: number): Promise<CheckoutResponse> {
  const signals = state.signals(ip, input, now);
  const result = scoreAbuse(ABUSE, signals);
  const reasons = abuseReasons(ABUSE, signals, result);
  const q = quote(input.amount, input.method, FEES);
  let status: CheckoutResponse['status'];
  if (result.decision === 'block') status = 'blocked';
  else if (state.giftLimitReached(ip, input, now)) {
    status = 'blocked';
    reasons.unshift(`Too many gifts from this network/device in 10 minutes (limit ${MAX_GIFTS_10M})`);
  } else if (input.scenario === 'declined') {
    status = 'declined';
    reasons.unshift('Simulated bank decline (demo outcome selector)');
  } else status = 'approved';
  state.record(ip, input, now, status);
  const id = receiptId();
  let matched = 0;
  let shared = false;
  if (status === 'approved') {
    matched = Math.min(input.matchRm, input.amount, MAX_MATCH_PER_GIFT_RM, state.matchRoom(ip, input, now));
    if (SHARED_PET_ID.test(input.petId)) {
      const agg = await getAggregate(now);
      if (agg.shared) {
        matched = Math.max(0, Math.min(matched, Math.floor(agg.pool.balanceRm)));
        shared = await writeRecord(
          {
            ts: now,
            petId: input.petId,
            amountRm: input.amount,
            matchedRm: matched,
            feeCents: Math.round(q.gatewayRm * 100),
            method: input.method,
            recurring: input.recurring,
            receiptId: id,
          },
          now,
        );
      }
    }
  }
  state.recordMatch(ip, input, now, matched);
  return {
    status,
    receiptId: id,
    review: result.decision === 'review',
    risk: { score: Math.round(result.score * 10000) / 10000, reasons },
    fees: { gateway_rm: q.gatewayRm, net_rm: status === 'approved' ? q.netRm : 0, route: q.recommended },
    matched_rm: matched,
    shared,
    ...(shared ? { ledger_ts: now } : {}),
    synthetic: true,
  };
}



export function createHandler(state = new RateState(), clock: () => number = Date.now): Handler {
  return async function handler(req, res) {
    if (req.method === 'GET') return send(res, 200, { ok: true, version: API_VERSION, simulated: true });
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return send(res, 405, { error: 'Method not allowed.' });
    }
    const ct = req.headers['content-type'];
    if (!(Array.isArray(ct) ? ct[0] : ct)?.toLowerCase().startsWith('application/json'))
      return send(res, 415, { error: 'Content-Type must be application/json.' });
    let body: unknown;
    try {
      body = await readBody(req);
    } catch {
      return send(res, 400, { error: 'Body must be valid JSON.' });
    }
    const v = validate(body);
    if (!v.ok) return send(res, 400, { error: v.message });
    return send(res, 200, await processCheckout(state, clientIp(req), v.value, clock()));
  };
}

export default createHandler();
