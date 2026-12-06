/**
 * Small, shared formatting + derivation helpers for the UI surfaces.
 */

import type { StoredState } from '../store/schema';
import type { UsageEstimate } from '../estimator';

export function formatEnergy(wh: number): string {
  if (wh < 1) return `${(wh * 1000).toFixed(0)} mWh`;
  if (wh < 1000) return `${wh.toFixed(wh < 10 ? 2 : 1)} Wh`;
  return `${(wh / 1000).toFixed(2)} kWh`;
}

export function formatWater(ml: number): string {
  if (ml < 1000) return `${ml.toFixed(ml < 10 ? 1 : 0)} mL`;
  return `${(ml / 1000).toFixed(2)} L`;
}

export function formatCo2(g: number): string {
  if (g < 1000) return `${g.toFixed(g < 10 ? 2 : 1)} g`;
  return `${(g / 1000).toFixed(2)} kg`;
}

/** Usage ratio for the nudging character: today's energy / daily budget. */
export function usageRatio(state: StoredState): number {
  const budget = state.settings.dailyBudget.energyWh;
  if (!budget || budget <= 0) return 0;
  return state.totals.today.energyWh / budget;
}

/**
 * Plain-language comparison for "what this means". A UK electric kettle draws
 * ~3000 W, so 1 minute of boiling is ~50 Wh.
 */
export function kettleMinutes(wh: number): string {
  const minutes = wh / 50;
  if (minutes < 0.1) return 'a brief flick of a kettle';
  if (minutes < 1) return `${Math.round(minutes * 60)} seconds of boiling a kettle`;
  return `about ${minutes.toFixed(1)} minutes of boiling a kettle`;
}

/** Sum estimates per provider id from the retained events for a given day set. */
export function perProviderEnergy(
  state: StoredState,
  predicate: (timestamp: number) => boolean,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const ev of state.events) {
    if (!predicate(ev.timestamp)) continue;
    out[ev.providerId] = (out[ev.providerId] ?? 0) + ev.estimate.energyWh;
  }
  return out;
}

export function trendArrow(todayWh: number, yesterdayWh: number): '↑' | '↓' | '→' {
  if (todayWh > yesterdayWh * 1.02) return '↑';
  if (todayWh < yesterdayWh * 0.98) return '↓';
  return '→';
}

export const emptyUsage = (): UsageEstimate => ({
  energyWh: 0,
  waterMl: 0,
  co2g: 0,
  confidence: 'medium',
  sourceNote: '',
});
