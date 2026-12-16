// Lazy, memoized loading of the notebook's exports. Fetched once per page load and kept in memory.

import { compileModel, type CompiledModel } from './model/gbm';
import type { DemoPet, GbmModel, Meta } from './model/types';

export interface AppData {
  model: CompiledModel;
  meta: Meta;
  pets: DemoPet[];
  /** stay_model.json size in bytes as transferred (uncompressed body length) */
  modelBytes: number;
}

let pending: Promise<AppData> | null = null;

async function fetchText(path: string): Promise<string> {
  const res = await fetch(import.meta.env.BASE_URL + path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.text();
}

export function loadData(): Promise<AppData> {
  if (!pending) {
    pending = Promise.all([
      fetchText('model/stay_model.json'),
      fetchText('model/meta.json'),
      fetchText('data/demo_pets.json'),
    ]).then(([modelText, metaText, petsText]) => ({
      model: compileModel(JSON.parse(modelText) as GbmModel),
      meta: JSON.parse(metaText) as Meta,
      pets: JSON.parse(petsText) as DemoPet[],
      modelBytes: new TextEncoder().encode(modelText).length,
    }));
    pending.catch(() => {
      pending = null; // allow retry after a network error
    });
  }
  return pending;
}
