/**
 * Estimator extension point.
 *
 * Turns a normalized usage event (provider + resolved token counts) into an
 * environmental estimate. v1 ships a single table-based implementation; swap in
 * a different Estimator without touching the rest of the app.
 *
 * Keep UsageEstimate and Estimator stable (see SPEC.md §7).
 */

import { resolveModelCost } from './models';

export interface UsageEstimate {
  energyWh: number;
  waterMl: number;
  co2g: number;
  confidence: 'low' | 'medium';
  /** e.g. 'Estimate based on X 2024'. Lets users trace the number. */
  sourceNote: string;
}

/**
 * A usage event after the background worker has normalized it: tokens are
 * filled in (from chars if needed) and the provider is known.
 */
export interface NormalizedUsageEvent {
  providerId: string;
  modelHint?: string;
  promptTokens: number;
  responseTokens: number;
  timestamp: number;
}

export interface Estimator {
  estimate(e: NormalizedUsageEvent): UsageEstimate;
}

/** Default, transparent, table-based estimator. */
export class TableEstimator implements Estimator {
  estimate(e: NormalizedUsageEvent): UsageEstimate {
    const { id, cost } = resolveModelCost(e.modelHint);
    const kTokens = (e.promptTokens + e.responseTokens) / 1000;

    const energyWh = kTokens * cost.energyWhPerKToken;
    const waterMl = (energyWh / 1000) * cost.waterMlPerKWh;
    const co2g = (energyWh / 1000) * cost.gCO2PerKWh;

    return {
      energyWh,
      waterMl,
      co2g,
      // We're more confident when we actually knew the model.
      confidence: id === 'unknown' ? 'low' : 'medium',
      sourceNote: cost.sourceNote,
    };
  }
}

/** The estimator instance used throughout the app. */
export const defaultEstimator: Estimator = new TableEstimator();

/** Add two estimates together (used for accumulating totals). */
export function addEstimates(a: UsageEstimate, b: UsageEstimate): UsageEstimate {
  return {
    energyWh: a.energyWh + b.energyWh,
    waterMl: a.waterMl + b.waterMl,
    co2g: a.co2g + b.co2g,
    confidence: a.confidence === 'low' || b.confidence === 'low' ? 'low' : 'medium',
    sourceNote: a.sourceNote,
  };
}

/** A zeroed estimate, useful as an accumulator seed. */
export function emptyEstimate(sourceNote = 'No usage recorded yet.'): UsageEstimate {
  return { energyWh: 0, waterMl: 0, co2g: 0, confidence: 'medium', sourceNote };
}
