/**
 * The penguin character pack. v1's only pack.
 *
 * Art is loaded from /public/characters/penguin/*.png via chrome.runtime
 * .getURL. If the user hasn't dropped real art in yet, the build still ships
 * placeholder PNGs, so nothing here blocks on assets.
 */

import type { CharacterPack, CharacterMood } from '../types';
import { penguinMoodFor, penguinCaption } from './states';

/**
 * Resolve an extension-relative resource path to a usable URL.
 * Falls back to the raw path outside an extension context (e.g. in tests).
 */
function asset(path: string): string {
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
      return chrome.runtime.getURL(path);
    }
  } catch {
    /* not in an extension context */
  }
  return path;
}

export const penguinPack: CharacterPack = {
  id: 'penguin',
  label: 'Penguin on an iceberg',
  description:
    'A penguin whose iceberg melts as your daily AI usage climbs. A gentle reminder, never a lecture.',
  moodFor(usageRatio: number): CharacterMood {
    return penguinMoodFor(usageRatio);
  },
  assets: {
    happy: asset('characters/penguin/happy.png'),
    worried: asset('characters/penguin/worried.png'),
    sad: asset('characters/penguin/sad.png'),
  },
  caption(mood: CharacterMood): string {
    return penguinCaption(mood);
  },
};
