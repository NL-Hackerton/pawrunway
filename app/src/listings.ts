// Unified view of demo pets and locally published campaigns, with predictions, goals,
// matching allocation and ledger aggregates.

import { useMemo } from 'preact/hooks';
import { LEDGER_EPOCH, MATCH_POOL_RM } from './config';
import type { AppData } from './data';
import { assess, type Assessment } from './model/assess';
import { formToRecord, type PetForm } from './model/features';
import { goalRm } from './model/goal';
import { allocate } from './model/matching';
import type { DemoPet, FeatureRecord, Meta } from './model/types';
import type { Campaign } from './share';
import { getCampaigns, getDonations, useStore, type Donation } from './store';

export interface Listing {
  id: string;
  name: string;
  species: 'dog' | 'cat';
  rescuer: string;
  record: FeatureRecord;
  description: string;
  openingRm: number;
  breedName: string;
  stateName: string;
  colorName: string;
  source: 'demo' | 'campaign';
  /** ordering key for "Newest" */
  createdAt: number;
}

export interface ListingView extends Listing {
  a: Assessment;
  goalRm: number;
  receivedRm: number;
  matchedRm: number;
  feesRm: number;
  /** opening balance + donations net of fees + matched funds */
  fundedRm: number;
  remainingGoalRm: number;
  allocationRm: number;
  matchAvailableRm: number;
  careDays: number;
  releasedRm: number;
}

export interface Views {
  list: ListingView[];
  byId: Map<string, ListingView>;
  poolRm: number;
  poolUsedRm: number;
  poolBalanceRm: number;
  donations: Donation[];
}

const DAY = 86_400_000;

function labelLookup(meta: Meta) {
  const breeds = new Map(meta.labels.breeds.map((b) => [b.BreedID, b.BreedName]));
  const states = new Map(meta.labels.states.map((s) => [s.StateID, s.StateName]));
  const colors = new Map(meta.labels.colors.map((c) => [c.ColorID, c.ColorName]));
  return {
    breed: (id: number) => breeds.get(id) ?? `Breed ${id}`,
    state: (id: number) => states.get(id) ?? `State ${id}`,
    color: (id: number) => colors.get(id) ?? '',
  };
}

export function demoListing(p: DemoPet, i: number): Listing {
  return {
    id: p.id,
    name: p.name,
    species: p.features.Type === 2 ? 'cat' : 'dog',
    rescuer: p.rescuer,
    record: p.features,
    description: p.description,
    openingRm: p.raised_rm,
    breedName: p.breed,
    stateName: p.state,
    colorName: p.color,
    source: 'demo',
    createdAt: i,
  };
}

export function campaignListing(c: Campaign, meta: Meta): Listing {
  const f: PetForm = c.form;
  const L = labelLookup(meta);
  return {
    id: c.id,
    name: f.name || 'Unnamed',
    species: f.Type === 2 ? 'cat' : 'dog',
    rescuer: f.rescuer || 'Local rescuer',
    record: formToRecord(f),
    description: f.description,
    openingRm: 0,
    breedName: L.breed(f.Breed1) + (f.Breed2 ? ` / ${L.breed(f.Breed2)}` : ''),
    stateName: L.state(f.State),
    colorName: L.color(f.Color1),
    source: 'campaign',
    createdAt: c.createdAt,
  };
}

/** Simulated days in care: demo pets get a deterministic synthetic history; campaigns count from publication. */
export function careDaysFor(l: Listing, now: number): number {
  if (l.source === 'campaign') return Math.max(0, Math.floor((now - l.createdAt) / DAY));
  let h = 0;
  for (const ch of l.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Math.max(0, Math.floor((now - Date.parse(LEDGER_EPOCH)) / DAY)) + (h % 30);
}

export function buildViews(
  data: AppData,
  campaigns: Campaign[],
  donations: Donation[],
  now = Date.now(),
  poolRm = MATCH_POOL_RM,
  includeDemo = true,
): Views {
  const listings = [...campaigns.map((c) => campaignListing(c, data.meta)), ...(includeDemo ? data.pets.map(demoListing) : [])];
  const assessed = listings.map((l) => {
    const a = assess(data.model, data.meta, l.record);
    return { l, a, goal: goalRm(a.goal) };
  });
  const alloc = allocate({
    goal: assessed.map((x) => Math.max(0, x.goal - x.l.openingRm)),
    pLong: assessed.map((x) => x.a.goal.pLong),
    pFast: assessed.map((x) => x.a.goal.pFast),
    rescuer: assessed.map((x) => x.l.rescuer),
    pool: poolRm,
    cap: data.meta.matching.rescuer_cap,
    floor: data.meta.matching.fast_floor,
  });
  const agg = new Map<string, { received: number; matched: number; fees: number; net: number }>();
  for (const d of donations) {
    const s = agg.get(d.petId) ?? { received: 0, matched: 0, fees: 0, net: 0 };
    s.received += d.amount;
    s.matched += d.matchedRm;
    s.fees += d.feeRm;
    s.net += d.netRm;
    agg.set(d.petId, s);
  }
  const poolUsedRm = donations.reduce((s, d) => s + d.matchedRm, 0);
  const poolBalanceRm = Math.max(0, poolRm - poolUsedRm);
  const list = assessed.map(({ l, a, goal }, i): ListingView => {
    const s = agg.get(l.id) ?? { received: 0, matched: 0, fees: 0, net: 0 };
    const fundedRm = l.openingRm + s.net + s.matched;
    const careDays = careDaysFor(l, now);
    const careRate = a.goal.dailyRm * a.goal.quantity;
    return {
      ...l,
      a,
      goalRm: goal,
      receivedRm: l.openingRm + s.received,
      matchedRm: s.matched,
      feesRm: s.fees,
      fundedRm,
      remainingGoalRm: Math.max(0, goal - fundedRm),
      allocationRm: alloc[i],
      matchAvailableRm: Math.max(0, Math.floor(Math.min(alloc[i] - s.matched, poolBalanceRm))),
      careDays,
      releasedRm: Math.min(fundedRm, careDays * careRate),
    };
  });
  return {
    list,
    byId: new Map(list.map((v) => [v.id, v])),
    poolRm,
    poolUsedRm,
    poolBalanceRm,
    donations,
  };
}

/**
 * View for a campaign opened from a shared link that is not published in this browser:
 * it is outside this browser's matching pool, so no match is offered.
 */
export function standaloneView(data: AppData, c: Campaign, donations: Donation[]): ListingView {
  return buildViews(data, [c], donations.filter((d) => d.petId === c.id), Date.now(), 0, false).list[0];
}

/** Views recomputed whenever the local store changes. */
export function useViews(data: AppData): Views {
  const version = useStore();
  return useMemo(() => buildViews(data, getCampaigns(), getDonations()), [data, version]);
}
