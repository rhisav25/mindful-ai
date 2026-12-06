/**
 * Character registry.
 *
 * To add a character pack: import it and add it to CHARACTER_PACKS. It will
 * automatically appear in the options page picker.
 */

import type { CharacterPack } from './types';
import { penguinPack } from './penguin/character';

export const CHARACTER_PACKS: CharacterPack[] = [penguinPack];

export const DEFAULT_CHARACTER_ID = penguinPack.id;

export function getCharacterPack(id: string): CharacterPack {
  return CHARACTER_PACKS.find((p) => p.id === id) ?? penguinPack;
}

export function listCharacterPacks(): CharacterPack[] {
  return CHARACTER_PACKS;
}

export * from './types';
