// The single place where a profile (form state) becomes the model's 21-feature vector.
// Feature order comes from meta.features (PLAN.md AD-3); never hard-code positions elsewhere.

import type { FeatureRecord } from './types';

export interface PetForm {
  name: string;
  Type: number; // 1 dog, 2 cat
  Age: number; // months
  Breed1: number;
  Breed2: number; // 0 = none
  Gender: number; // 1 male, 2 female, 3 mixed group
  Color1: number;
  Color2: number; // 0 = none
  Color3: number; // 0 = none
  MaturitySize: number; // 1-4
  FurLength: number; // 1-3
  Vaccinated: number; // 1 yes, 2 no, 3 not sure
  Dewormed: number;
  Sterilized: number;
  Health: number; // 1 healthy, 2 minor injury, 3 serious injury
  Quantity: number;
  Fee: number; // RM
  State: number; // StateID
  VideoAmt: number;
  PhotoAmt: number;
  description: string;
  /** Demo-only form input; production uses the platform's own listing count. */
  rescuer_listings: number;
  rescuer: string;
}

/** Numeric input ranges enforced by the form (and by decoding of shared links). */
export const RANGES = {
  Age: [0, 255],
  Quantity: [1, 20],
  Fee: [0, 3000],
  PhotoAmt: [0, 30],
  VideoAmt: [0, 8],
  rescuer_listings: [1, 1000],
} as const satisfies Record<string, readonly [number, number]>;

export type RangedField = keyof typeof RANGES;

/** Allowed codes for coded fields; anything else falls back to the first code. */
const CODES: Record<string, number[]> = {
  Type: [1, 2],
  Gender: [1, 2, 3],
  MaturitySize: [1, 2, 3, 4],
  FurLength: [1, 2, 3],
  Vaccinated: [1, 2, 3],
  Dewormed: [1, 2, 3],
  Sterilized: [1, 2, 3],
  Health: [1, 2, 3],
};

/** Parse user input to an integer inside [lo, hi]. Non-numeric input yields the fallback. */
export function clampInt(raw: unknown, lo: number, hi: number, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || (typeof raw === 'string' && raw.trim() === '')) return fallback;
  return Math.min(hi, Math.max(lo, Math.round(n)));
}

/** Whitespace word count; matches Python's str.split() used in the notebook. */
export function countWords(text: string): number {
  const t = text.trim();
  return t === '' ? 0 : t.split(/\s+/u).length;
}

export function defaultForm(): PetForm {
  return {
    name: '',
    Type: 1,
    Age: 12,
    Breed1: 307,
    Breed2: 0,
    Gender: 1,
    Color1: 1,
    Color2: 0,
    Color3: 0,
    MaturitySize: 2,
    FurLength: 1,
    Vaccinated: 2,
    Dewormed: 2,
    Sterilized: 2,
    Health: 1,
    Quantity: 1,
    Fee: 0,
    State: 41326,
    VideoAmt: 0,
    PhotoAmt: 3,
    description: '',
    rescuer_listings: 1,
    rescuer: '',
  };
}

/** Coerce any (possibly untrusted, e.g. decoded from a link) object into a valid PetForm. */
export function sanitizeForm(raw: object): PetForm {
  // every field read below is type-checked and clamped, so the record view is safe
  const input = raw as Record<string, unknown>;
  const d = defaultForm();
  const out: PetForm = { ...d };
  for (const [k, [lo, hi]] of Object.entries(RANGES) as [RangedField, readonly [number, number]][]) {
    out[k] = clampInt(input[k], lo, hi, d[k]);
  }
  for (const [k, codes] of Object.entries(CODES)) {
    const v = clampInt(input[k], -1e9, 1e9, NaN);
    (out as unknown as Record<string, number>)[k] = codes.includes(v) ? v : codes[0];
  }
  for (const k of ['Breed1', 'Breed2', 'Color1', 'Color2', 'Color3', 'State'] as const) {
    out[k] = clampInt(input[k], 0, 1_000_000, d[k]);
  }
  if (out.Color1 < 1 || out.Color1 > 7) out.Color1 = 1;
  for (const k of ['Color2', 'Color3'] as const) if (out[k] > 7) out[k] = 0;
  out.name = typeof input.name === 'string' ? input.name.slice(0, 60) : '';
  out.rescuer = typeof input.rescuer === 'string' ? input.rescuer.slice(0, 80) : '';
  out.description = typeof input.description === 'string' ? input.description.slice(0, 5000) : '';
  return out;
}

/** Named feature record for a form. */
export function formToRecord(f: PetForm): FeatureRecord {
  return {
    Type: f.Type,
    Age: f.Age,
    Breed1: f.Breed1,
    Breed2: f.Breed2,
    Gender: f.Gender,
    Color1: f.Color1,
    Color2: f.Color2,
    Color3: f.Color3,
    MaturitySize: f.MaturitySize,
    FurLength: f.FurLength,
    Vaccinated: f.Vaccinated,
    Dewormed: f.Dewormed,
    Sterilized: f.Sterilized,
    Health: f.Health,
    Quantity: f.Quantity,
    Fee: f.Fee,
    State: f.State,
    VideoAmt: f.VideoAmt,
    PhotoAmt: f.PhotoAmt,
    desc_words: countWords(f.description),
    rescuer_listings: f.rescuer_listings,
  };
}

/** Ordered feature vector; throws if the record lacks a feature named in meta.features. */
export function toVector(rec: FeatureRecord, order: string[]): number[] {
  return order.map((name) => {
    const v = rec[name];
    if (typeof v !== 'number') throw new Error(`missing feature ${name}`);
    return v;
  });
}

export function formToVector(f: PetForm, order: string[]): number[] {
  return toVector(formToRecord(f), order);
}
