import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compileModel } from '../src/model/gbm';
import type { AbuseModel, DemoPet, GbmModel, Meta } from '../src/model/types';

const pub = resolve(__dirname, '../public');
const read = (p: string): unknown => JSON.parse(readFileSync(resolve(pub, p), 'utf8'));

export const rawModel = read('model/stay_model.json') as GbmModel;
export const model = compileModel(rawModel);
export const meta = read('model/meta.json') as Meta;
export const abuse = read('model/abuse_model.json') as AbuseModel;
export const pets = read('data/demo_pets.json') as DemoPet[];
export const parity = read('model/parity.json') as { features: string[]; rows: number[][]; probs: number[][] };
