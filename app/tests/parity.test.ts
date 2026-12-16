import { describe, expect, it } from 'vitest';
import { predictProba, rawScores, saabas } from '../src/model/gbm';
import { toVector } from '../src/model/features';
import { meta, model, parity, pets, rawModel } from './helpers';

describe('browser evaluator matches the notebook export', () => {
  it('uses the contract format and feature order', () => {
    expect(rawModel.format).toBe('pawrunway-gbm-v1');
    expect(rawModel.num_class).toBe(5);
    expect(rawModel.feature_names).toEqual(meta.features);
    expect(parity.features).toEqual(meta.features);
    expect(parity.rows).toHaveLength(200);
  });

  it('reproduces all 200 parity rows within 1e-9', () => {
    let maxDiff = 0;
    parity.rows.forEach((row, i) => {
      const p = predictProba(model, row);
      p.forEach((v, k) => {
        maxDiff = Math.max(maxDiff, Math.abs(v - parity.probs[i][k]));
      });
    });
    expect(maxDiff).toBeLessThanOrEqual(1e-9);
  });

  it('probabilities sum to 1', () => {
    for (const row of parity.rows.slice(0, 20)) {
      const s = predictProba(model, row).reduce((a, b) => a + b, 0);
      expect(Math.abs(s - 1)).toBeLessThan(1e-12);
    }
  });

  it('Saabas contributions plus bias equal the class-4 raw score', () => {
    for (const row of parity.rows.slice(0, 50)) {
      const { bias, contrib } = saabas(model, row, 4);
      const total = bias + contrib.reduce((a, b) => a + b, 0);
      expect(Math.abs(total - rawScores(model, row)[4])).toBeLessThan(1e-9);
    }
  });

  it('scores every demo pet from its feature record', () => {
    for (const pet of pets) {
      expect(pet.synthetic).toBe(true);
      const p = predictProba(model, toVector(pet.features, meta.features));
      expect(p.every((v) => v > 0 && v < 1)).toBe(true);
    }
  });
});
