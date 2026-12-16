// Shared simulated ledger (Vercel Node serverless function GET /api/ledger, plus helpers used by checkout).
//
// Every approved simulated donation is stored as one private Vercel Blob whose pathname encodes the whole record,
// so listing the prefix is enough to rebuild the ledger (no per-blob reads):
//   ledger/v1/{tsMs}_{petId}_{amountRm}_{matchedRm}_{feeCents}_{method}_{recurring0|1}_{receiptId}.json
// No IP address, device fingerprint or card token is ever stored.
//
// Demo limitation: the aggregate cache and the GET rate limiter live in one function instance's memory.

import { list, put } from '@vercel/blob';
import { MATCH_POOL_RM } from '../src/config';
import { METHODS, type PaymentMethod } from '../src/payments/fees';
import { clientIp, send, WindowLimiter, type Handler } from './http';

export const LEDGER_PREFIX = 'ledger/v1/';
const CACHE_MS = 30_000;
const BLOB_TIMEOUT_MS = 1500;
const PAGE_SIZE = 1000;
const MAX_PAGES = 5;
const RECENT = 50;
const GET_LIMIT_PER_MIN = 60;

/** Pet ids allowed in the shared ledger: synthetic demo pets and published campaigns. */
export const SHARED_PET_ID = /^(demo-\d{3}|c-[a-z0-9]{4,40})$/;
const RECEIPT_ID = /^SIM-[0-9A-F]{12}$/;
const PATHNAME = new RegExp(
  `^${LEDGER_PREFIX}(\\d{1,15})_(demo-\\d{3}|c-[a-z0-9]{4,40})_(\\d{1,5})_(\\d{1,5})_(\\d{1,7})_(${METHODS.join('|')})_([01])_(SIM-[0-9A-F]{12})\\.json$`,
);

export interface LedgerRecord {
  ts: number;
  petId: string;
  amountRm: number;
  matchedRm: number;
  feeCents: number;
  method: PaymentMethod;
  recurring: boolean;
  receiptId: string;
}

export function encodePathname(r: LedgerRecord): string {
  if (!SHARED_PET_ID.test(r.petId) || !RECEIPT_ID.test(r.receiptId)) throw new Error('record not shareable');
  return `${LEDGER_PREFIX}${r.ts}_${r.petId}_${r.amountRm}_${r.matchedRm}_${r.feeCents}_${r.method}_${r.recurring ? 1 : 0}_${r.receiptId}.json`;
}

export function parsePathname(pathname: string): LedgerRecord | null {
  const m = PATHNAME.exec(pathname);
  if (!m) return null;
  const amountRm = Number(m[3]);
  const matchedRm = Number(m[4]);
  if (matchedRm > amountRm) return null;
  return {
    ts: Number(m[1]),
    petId: m[2],
    amountRm,
    matchedRm,
    feeCents: Number(m[5]),
    method: m[6] as PaymentMethod, // constrained by the METHODS alternation in PATHNAME
    recurring: m[7] === '1',
    receiptId: m[8],
  };
}

export interface PetTotals {
  receivedRm: number;
  matchedRm: number;
  feesRm: number;
  count: number;
}

export interface LedgerAggregate {
  shared: true;
  updatedAt: number;
  /** newest record timestamp included (0 when empty) */
  newestTs: number;
  truncated: boolean;
  totals: { donations: number; grossRm: number; matchedRm: number; feesRm: number; netRm: number };
  pool: { sizeRm: number; usedRm: number; balanceRm: number };
  perPet: Record<string, PetTotals>;
  recent: LedgerRecord[];
}

export type SharedUnavailable = { shared: false; reason: string };

const round2 = (n: number) => Math.round(n * 100) / 100;

export function aggregate(records: LedgerRecord[], updatedAt: number, truncated = false): LedgerAggregate {
  const unique = new Map<string, LedgerRecord>();
  for (const r of records) unique.set(r.receiptId, r);
  const sorted = [...unique.values()].sort((a, b) => a.ts - b.ts);
  const perPet: Record<string, PetTotals> = {};
  let gross = 0;
  let matched = 0;
  let feeCents = 0;
  for (const r of sorted) {
    const p = (perPet[r.petId] ??= { receivedRm: 0, matchedRm: 0, feesRm: 0, count: 0 });
    p.receivedRm += r.amountRm;
    p.matchedRm += r.matchedRm;
    p.feesRm = round2(p.feesRm + r.feeCents / 100);
    p.count += 1;
    gross += r.amountRm;
    matched += r.matchedRm;
    feeCents += r.feeCents;
  }
  const feesRm = feeCents / 100;
  return {
    shared: true,
    updatedAt,
    newestTs: sorted.length ? sorted[sorted.length - 1].ts : 0,
    truncated,
    totals: { donations: sorted.length, grossRm: gross, matchedRm: matched, feesRm, netRm: round2(gross - feesRm + matched) },
    pool: { sizeRm: MATCH_POOL_RM, usedRm: matched, balanceRm: Math.max(0, MATCH_POOL_RM - matched) },
    perPet,
    recent: sorted.slice(-RECENT).reverse(),
  };
}

function withTimeout<T>(work: (signal: AbortSignal) => Promise<T>, ms = BLOB_TIMEOUT_MS): Promise<T> {
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  // executor form instead of Promise.withResolvers: the function runtime may be Node 20
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctrl.abort();
      reject(new Error('blob request timed out'));
    }, ms);
  });
  return Promise.race([work(ctrl.signal), timeout]).finally(() => clearTimeout(timer));
}

function configured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

// --- per-instance cache of the aggregate ---

let cache: { at: number; records: LedgerRecord[]; agg: LedgerAggregate } | null = null;

/** Test seam: drop the in-memory cache. */
export function resetLedgerCache(): void {
  cache = null;
}

async function listAll(): Promise<{ records: LedgerRecord[]; truncated: boolean }> {
  const records: LedgerRecord[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await withTimeout((abortSignal) => list({ prefix: LEDGER_PREFIX, limit: PAGE_SIZE, cursor, abortSignal }));
    for (const b of res.blobs) {
      const r = parsePathname(b.pathname);
      if (r) records.push(r);
    }
    if (!res.hasMore || !res.cursor) return { records, truncated: false };
    cursor = res.cursor;
  }
  return { records, truncated: true };
}

/** Shared aggregate, cached for 30 s per instance. */
export async function getAggregate(now = Date.now()): Promise<LedgerAggregate | SharedUnavailable> {
  if (!configured()) return { shared: false, reason: 'Shared ledger storage is not configured.' };
  if (cache && now - cache.at < CACHE_MS) return cache.agg;
  try {
    const { records, truncated } = await listAll();
    cache = { at: now, records, agg: aggregate(records, now, truncated) };
    return cache.agg;
  } catch {
    return { shared: false, reason: 'Shared ledger storage is unavailable.' };
  }
}

/** Store one approved donation. Resolves false on any failure or timeout; never throws. */
export async function writeRecord(r: LedgerRecord, now = Date.now()): Promise<boolean> {
  if (!configured() || !SHARED_PET_ID.test(r.petId)) return false;
  try {
    const pathname = encodePathname(r);
    await withTimeout((abortSignal) =>
      put(pathname, JSON.stringify(r), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: false,
        contentType: 'application/json',
        abortSignal,
      }),
    );
    if (cache) {
      // merge our own write so this instance's next read includes it without re-listing
      cache.records.push(r);
      cache.agg = aggregate(cache.records, now, cache.agg.truncated);
    }
    return true;
  } catch {
    return false;
  }
}

// --- GET /api/ledger ---

export function createLedgerHandler(limiter = new WindowLimiter(GET_LIMIT_PER_MIN, 60_000), clock: () => number = Date.now): Handler {
  return async function handler(req, res) {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return send(res, 405, { error: 'Method not allowed.' });
    }
    const now = clock();
    if (!limiter.allow(clientIp(req), now)) {
      res.setHeader('Retry-After', '60');
      return send(res, 429, { error: 'Too many requests.' });
    }
    const agg = await getAggregate(now);
    return send(res, 200, agg, agg.shared ? 'public, max-age=0, s-maxage=10, stale-while-revalidate=20' : 'no-store');
  };
}

export default createLedgerHandler();
