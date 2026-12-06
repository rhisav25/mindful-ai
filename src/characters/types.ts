/**
 * Character (nudging) extension point.
 *
 * A CharacterPack maps the user's daily usage ratio to an emotional mood and
 * provides the art + copy for each mood. Adding a new character is a drop-in:
 * create a pack, register it, and it shows up in the options picker.
 *
 * Keep CharacterMood and CharacterPack stable (see SPEC.md §7).
 */

export type CharacterMood = 'happy' | 'worried' | 'sad';

export const MOODS: readonly CharacterMood[] = ['happy', 'worried', 'sad'] as const;

export interface CharacterPack {
  /** Stable id, e.g. 'penguin'. */
  id: string;
  /** Human-readable label, e.g. 'Penguin on an iceberg'. */
  label: string;
  description: string;
  /**
   * Map cumulative daily usage (0..1+ of the daily budget) to a mood.
   * Values above 1 mean the budget has been exceeded.
   */
  moodFor(usageRatio: number): CharacterMood;
  /** Image URLs per mood, resolved via chrome.runtime.getURL. */
  assets: Record<CharacterMood, string>;
  /** Short, non-preachy text shown near the character. */
  caption(mood: CharacterMood, usageRatio: number): string;
}
