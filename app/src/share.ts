// Shareable campaign links: '#/c/<base64url(json)>'. No Preact imports (also used by the widget).

import { sanitizeForm, type PetForm } from './model/features';

/** Upper bound on encoded share data / inline widget profiles (characters). */
export const MAX_SHARE_LENGTH = 48_000;
/** Shared publication times are clamped to [this, now]. */
const EARLIEST_CAMPAIGN = Date.UTC(2026, 0, 1);

export interface Campaign {
  id: string;
  form: PetForm;
  createdAt: number;
}

interface SharePayload {
  v: 1;
  id: string;
  t: number;
  f: PetForm;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function encodeCampaign(c: Campaign): string {
  const payload: SharePayload = { v: 1, id: c.id, t: c.createdAt, f: c.form };
  return toBase64Url(JSON.stringify(payload));
}

/** Decode a shared campaign; returns null for anything malformed. Fields are re-validated and clamped. */
export function decodeCampaign(data: string): Campaign | null {
  try {
    if (data.length > MAX_SHARE_LENGTH || !/^[A-Za-z0-9_-]{8,}$/.test(data)) return null;
    const p: unknown = JSON.parse(fromBase64Url(data));
    if (typeof p !== 'object' || p === null || !('v' in p) || p.v !== 1 || !('f' in p) || typeof p.f !== 'object' || p.f === null)
      return null;
    const id = 'id' in p && typeof p.id === 'string' && /^c-[a-z0-9]{4,40}$/.test(p.id) ? p.id : 'c-shared';
    const now = Date.now();
    const t = 't' in p && typeof p.t === 'number' && Number.isFinite(p.t) ? Math.min(now, Math.max(EARLIEST_CAMPAIGN, p.t)) : now;
    const form = sanitizeForm(p.f);
    if (!form.name.trim()) return null;
    return { id, form, createdAt: t };
  } catch {
    return null;
  }
}
