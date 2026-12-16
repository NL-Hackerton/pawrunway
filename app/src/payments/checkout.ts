// Browser client for the simulated checkout function.

import { CHECKOUT_TIMEOUT_MS } from '../config';
import type { PaymentMethod } from './fees';

export interface CheckoutRequest {
  petId: string;
  amount: number;
  currency: 'MYR';
  method: PaymentMethod;
  recurring: boolean;
  scenario: 'auto' | 'success' | 'declined' | 'attack-demo';
  client: { fingerprint: string; elapsedMs: number };
  cardToken?: string;
  /** 1:1 match this browser's pool logic offers; the server clamps it to the shared pool */
  matchRm?: number;
}

export interface CheckoutResult {
  status: 'approved' | 'declined' | 'blocked';
  receiptId: string;
  review?: boolean;
  risk: { score: number; reasons: string[] };
  fees: { gateway_rm: number; net_rm: number; route: string };
  /** match accepted by the server */
  matched_rm?: number;
  /** written to the shared ledger */
  shared?: boolean;
  ledger_ts?: number;
}

export type CheckoutOutcome = { ok: true; result: CheckoutResult } | { ok: false };

function isResult(v: unknown): v is CheckoutResult {
  if (typeof v !== 'object' || v === null) return false;
  if (!('status' in v) || !('receiptId' in v) || !('risk' in v) || !('fees' in v)) return false;
  return ['approved', 'declined', 'blocked'].includes(String(v.status)) && typeof v.receiptId === 'string';
}

/** POST /api/checkout with a timeout; any network error, timeout, non-2xx or malformed body is "unavailable". */
export async function checkout(req: CheckoutRequest, timeoutMs = CHECKOUT_TIMEOUT_MS): Promise<CheckoutOutcome> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal: ctrl.signal,
    });
    if (!res.ok) return { ok: false };
    const body: unknown = await res.json();
    return isResult(body) ? { ok: true, result: body } : { ok: false };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}
