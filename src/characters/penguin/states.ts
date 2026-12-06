/**
 * Penguin mood state machine.
 *
 * Pure, side-effect-free, and unit-tested. The thresholds live here so the
 * pack's personality is easy to tune in one place.
 *
 * Default thresholds (SPEC.md §8):
 *   happy   < 0.5
 *   worried < 1.0
 *   sad    >= 1.0   (the iceberg has visibly melted)
 */

import type { CharacterMood } from '../types';

export const PENGUIN_THRESHOLDS = {
  worried: 0.5,
  sad: 1.0,
} as const;

export function penguinMoodFor(usageRatio: number): CharacterMood {
  const ratio = Number.isFinite(usageRatio) ? Math.max(0, usageRatio) : 0;
  if (ratio >= PENGUIN_THRESHOLDS.sad) return 'sad';
  if (ratio >= PENGUIN_THRESHOLDS.worried) return 'worried';
  return 'happy';
}

const CAPTIONS: Record<CharacterMood, string> = {
  happy: 'Having a good day.',
  worried: 'Getting warm up here.',
  sad: 'The ice is melting.',
};

export function penguinCaption(mood: CharacterMood): string {
  return CAPTIONS[mood];
}
