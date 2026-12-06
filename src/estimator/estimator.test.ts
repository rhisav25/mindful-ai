import { describe, it, expect } from 'vitest';
import { TableEstimator, addEstimates, emptyEstimate } from './index';
import { MODEL_COSTS, FALLBACK_COST, resolveModelCost } from './models';

const est = new TableEstimator();

describe('TableEstimator', () => {
  it('scales energy linearly with tokens', () => {
    const one = est.estimate({
      providerId: 'claude',
      modelHint: 'claude-sonnet-5-5',
      promptTokens: 500,
      responseTokens: 500,
      timestamp: 0,
    });
    const two = est.estimate({
      providerId: 'claude',
      modelHint: 'claude-sonnet-5-5',
      promptTokens: 1000,
      responseTokens: 1000,
      timestamp: 0,
    });
    expect(two.energyWh).toBeCloseTo(one.energyWh * 2, 6);
  });

  it('uses the model table value for a known model', () => {
    const r = est.estimate({
      providerId: 'claude',
      modelHint: 'claude-haiku',
      promptTokens: 1000,
      responseTokens: 0,
      timestamp: 0,
    });
    expect(r.energyWh).toBeCloseTo(MODEL_COSTS['claude-haiku'].energyWhPerKToken, 6);
    expect(r.confidence).toBe('medium');
  });

  it('falls back with low confidence for unknown models', () => {
    const r = est.estimate({
      providerId: 'x',
      modelHint: 'totally-unknown',
      promptTokens: 1000,
      responseTokens: 1000,
      timestamp: 0,
    });
    expect(r.energyWh).toBeCloseTo(FALLBACK_COST.energyWhPerKToken * 2, 6);
    expect(r.confidence).toBe('low');
  });

  it('derives water and co2 from energy', () => {
    const r = est.estimate({
      providerId: 'claude',
      modelHint: 'claude-sonnet',
      promptTokens: 2000,
      responseTokens: 0,
      timestamp: 0,
    });
    expect(r.waterMl).toBeGreaterThan(0);
    expect(r.co2g).toBeGreaterThan(0);
  });
});

describe('resolveModelCost', () => {
  it('matches the longest key prefix', () => {
    expect(resolveModelCost('gpt-4o-2024').id).toBe('gpt-4o');
    expect(resolveModelCost('claude-opus-4-8').id).toBe('claude-opus');
  });
  it('returns unknown for no hint', () => {
    expect(resolveModelCost(undefined).id).toBe('unknown');
  });
});

describe('addEstimates', () => {
  it('sums component fields and downgrades confidence', () => {
    const a = { ...emptyEstimate(), energyWh: 1, confidence: 'medium' as const };
    const b = { ...emptyEstimate(), energyWh: 2, confidence: 'low' as const };
    const sum = addEstimates(a, b);
    expect(sum.energyWh).toBe(3);
    expect(sum.confidence).toBe('low');
  });
});
