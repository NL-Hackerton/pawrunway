// Local state: published campaigns and simulated donations (localStorage, memory fallback).

import { useEffect, useState } from 'preact/hooks';
import type { PaymentMethod } from './payments/fees';
import type { Campaign } from './share';
import { getJSON, setJSON } from './storage';

export interface Donation {
  receiptId: string;
  petId: string;
  amount: number;
  method: PaymentMethod;
  recurring: boolean;
  feeRm: number;
  netRm: number;
  matchedRm: number;
  t: number;
  /** written to the shared ledger by the checkout function */
  shared?: boolean;
  /** shared-ledger timestamp of that record */
  ledgerTs?: number;
}

const K_CAMPAIGNS = 'pawrunway.campaigns.v1';
const K_DONATIONS = 'pawrunway.donations.v1';
const K_DEVICE = 'pawrunway.device.v1';

let campaigns: Campaign[] = getJSON<Campaign[]>(K_CAMPAIGNS, []).filter((c) => c && typeof c.id === 'string');
let donations: Donation[] = getJSON<Donation[]>(K_DONATIONS, []).filter((d) => d && typeof d.petId === 'string');
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

export function getCampaigns(): Campaign[] {
  return campaigns;
}

export function getDonations(): Donation[] {
  return donations;
}

export function saveCampaign(c: Campaign): void {
  campaigns = [c, ...campaigns.filter((x) => x.id !== c.id)];
  setJSON(K_CAMPAIGNS, campaigns);
  emit();
}

export function addDonation(d: Donation): void {
  donations = [...donations, d];
  setJSON(K_DONATIONS, donations);
  emit();
}

/** Re-render on any store change. Returns a version counter usable as a memo dependency. */
export function useStore(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const l = () => setV((x) => x + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return v;
}

export function randomId(len = 10): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}

/** Stable pseudonymous device id used only for the simulated checkout's rate limits. */
export function deviceId(): string {
  let id = getJSON<string | null>(K_DEVICE, null);
  if (!id || !/^[a-z0-9]{6,64}$/.test(id)) {
    id = randomId(16);
    setJSON(K_DEVICE, id);
  }
  return id;
}

