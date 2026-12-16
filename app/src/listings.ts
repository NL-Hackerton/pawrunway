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
import { useShared, type SharedLedger, type SharedState } from './sharedLedger';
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
  /** this browser's simulated donations */
  donations: Donation[];
  /** shared ledger when available (totals then cover all visitors), else null */
  shared: SharedLedger | null;
  sharedState: SharedState['kind'];
}

/** Money attributed to one animal from one source (a donation, or a shared per-animal total). */
export interface Contribution {
  petId: string;
  receivedRm: number;
  matchedRm: number;
  feesRm: number;
  netRm: number;
}

/** Is this local donation already counted in the shared aggregate? */
export function inShared(d: Donation, shared: SharedLedger, recentIds: Set<string>): boolean {
  return recentIds.has(d.receiptId) || (d.shared === true && d.ledgerTs !== undefined && d.ledgerTs <= shared.newestTs);
}

/**
 * Contributions to show: the shared per-animal totals plus this browser's donations not yet in them
 * (pending behind the cache, or never shared); without a shared ledger, this browser's donations only.
 */
export function contributionsFor(donations: Donation[], shared: SharedLedger | null): Contribution[] {
  const local = (d: Donation): Contribution => ({
    petId: d.petId,
    receivedRm: d.amount,
    matchedRm: d.matchedRm,
    feesRm: d.feeRm,
    netRm: d.netRm,
  });
  if (!shared) return donations.map(local);
  const recentIds = new Set(shared.recent.map((r) => r.receiptId));
  const fromShared = Object.entries(shared.perPet).map(
    ([petId, p]): Contribution => ({
      petId,
      receivedRm: p.receivedRm,
      matchedRm: p.matchedRm,
      feesRm: p.feesRm,
      netRm: p.receivedRm - p.feesRm,
    }),
  );
  return [...fromShared, ...donations.filter((d) => !inShared(d, shared, recentIds)).map(local)];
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
  sharedState: SharedState = { kind: 'failed' },
  now = Date.now(),
  poolRm = MATCH_POOL_RM,
  includeDemo = true,
): Views {
  const shared = sharedState.kind === 'ok' ? sharedState.ledger : null;
  const contributions = contributionsFor(donations, shared);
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
  for (const c of contributions) {
    const s = agg.get(c.petId) ?? { received: 0, matched: 0, fees: 0, net: 0 };
    s.received += c.receivedRm;
    s.matched += c.matchedRm;
    s.fees += c.feesRm;
    s.net += c.netRm;
    agg.set(c.petId, s);
  }
  const poolUsedRm = contributions.reduce((s, c) => s + c.matchedRm, 0);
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
    shared,
    sharedState: sharedState.kind,
  };
}

/**
 * View for a campaign opened from a shared link that is not published in this browser:
 * it is outside this browser's matching pool, so no match is offered.
 */
export function standaloneView(data: AppData, c: Campaign, donations: Donation[], sharedState: SharedState): ListingView {
  return buildViews(data, [c], donations.filter((d) => d.petId === c.id), sharedState, Date.now(), 0, false).list[0];
}

/** Views recomputed whenever the local store or the shared ledger changes. */
export function useViews(data: AppData): Views {
  const version = useStore();
  const sharedState = useShared();
  return useMemo(() => buildViews(data, getCampaigns(), getDonations(), sharedState), [data, version, sharedState]);
}
