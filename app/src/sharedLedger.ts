// Client for GET /api/ledger: the simulated ledger shared by all visitors.
// Falls back to this browser's local ledger when the endpoint fails or storage is not configured.

import { useEffect, useState } from 'preact/hooks';

export interface SharedRecord {
  ts: number;
  petId: string;
  amountRm: number;
  matchedRm: number;
  feeCents: number;
  method: string;
  recurring: boolean;
  receiptId: string;
}

export interface SharedLedger {
  shared: true;
  updatedAt: number;
  newestTs: number;
  totals: { donations: number; grossRm: number; matchedRm: number; feesRm: number; netRm: number };
  pool: { sizeRm: number; usedRm: number; balanceRm: number };
  perPet: Record<string, { receivedRm: number; matchedRm: number; feesRm: number; count: number }>;
  recent: SharedRecord[];
}

export type SharedState = { kind: 'loading' } | { kind: 'ok'; ledger: SharedLedger } | { kind: 'failed' };

const TIMEOUT_MS = 4000;
let state: SharedState = { kind: 'loading' };
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function isLedger(v: unknown): v is SharedLedger {
  if (typeof v !== 'object' || v === null || !('shared' in v) || v.shared !== true) return false;
  return 'perPet' in v && typeof v.perPet === 'object' && 'recent' in v && Array.isArray(v.recent) && 'pool' in v && 'totals' in v;
}

function setState(s: SharedState): void {
  state = s;
  for (const l of listeners) l();
}

/** Fetch (or re-fetch) the shared ledger. A failed refresh keeps the last good copy. */
export function refreshShared(): Promise<void> {
  if (inflight) return inflight;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  inflight = fetch('/api/ledger', { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((body: unknown) => {
      if (isLedger(body)) setState({ kind: 'ok', ledger: body });
      else if (state.kind !== 'ok') setState({ kind: 'failed' });
    })
    .catch(() => {
      if (state.kind !== 'ok') setState({ kind: 'failed' });
    })
    .finally(() => {
      clearTimeout(timer);
      inflight = null;
    });
  return inflight;
}

export function getShared(): SharedState {
  return state;
}

/** Current shared-ledger state; triggers the first fetch. */
export function useShared(): SharedState {
  const [s, setS] = useState(state);
  useEffect(() => {
    const l = () => setS(state);
    listeners.add(l);
    if (state.kind === 'loading' && !inflight) void refreshShared();
    return () => {
      listeners.delete(l);
    };
  }, []);
  return s;
}
