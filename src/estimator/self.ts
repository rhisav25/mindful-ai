/**
 * The extension's own footprint ("self-aware accounting").
 *
 * Being honest about our own overhead matters: an extension that tracks
 * resource use should count itself too. These are small, deliberately
 * conservative constants.
 */

import type { UsageEstimate } from './index';
import { G_CO2_PER_KWH, WATER_ML_PER_KWH } from './models';

/** Rough energy cost of the content script being active, per minute. */
export const SELF_WH_PER_ACTIVE_MINUTE = 0.02;

/** Rough energy cost of persisting a single usage event (storage write + UI). */
export const SELF_WH_PER_EVENT = 0.005;

function toEstimate(energyWh: number, note: string): UsageEstimate {
  return {
    energyWh,
    waterMl: (energyWh / 1000) * WATER_ML_PER_KWH,
    co2g: (energyWh / 1000) * G_CO2_PER_KWH,
    confidence: 'low',
    sourceNote: note,
  };
}

/** Overhead for one stored event. */
export function selfEventOverhead(): UsageEstimate {
  return toEstimate(SELF_WH_PER_EVENT, "Extension's own storage/processing overhead per event.");
}

/** Overhead for the content script being active for `minutes` minutes. */
export function selfActiveOverhead(minutes: number): UsageEstimate {
  const m = Math.max(0, minutes);
  return toEstimate(m * SELF_WH_PER_ACTIVE_MINUTE, "Extension's own runtime overhead while active.");
}
