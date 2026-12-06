import { describe, it, expect } from 'vitest';
import { migrate, defaultState, CURRENT_SCHEMA_VERSION, dateKey, weekKey } from './schema';

describe('schema migrations', () => {
  it('returns defaults for empty / invalid input', () => {
    expect(migrate(undefined).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrate(null).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrate(42).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it('preserves known settings while filling defaults', () => {
    const migrated = migrate({ settings: { dailyBudget: { energyWh: 123 } } });
    expect(migrated.settings.dailyBudget.energyWh).toBe(123);
    // other settings fall back to defaults
    expect(migrated.settings.activeCharacterId).toBe(defaultState().settings.activeCharacterId);
  });

  it('keeps an existing events array', () => {
    const migrated = migrate({ events: [] });
    expect(Array.isArray(migrated.events)).toBe(true);
  });

  it('merges enabledProviders onto defaults', () => {
    const migrated = migrate({ settings: { enabledProviders: { chatgpt: false } } });
    expect(migrated.settings.enabledProviders.chatgpt).toBe(false);
    expect(migrated.settings.enabledProviders.claude).toBe(true);
  });
});

describe('date/week keys', () => {
  it('formats a stable date key', () => {
    expect(dateKey(new Date('2026-12-06T10:00:00'))).toBe('2026-12-06');
  });
  it('produces an ISO-week key', () => {
    expect(weekKey(new Date('2026-12-06T10:00:00'))).toMatch(/^2026-W\d{2}$/);
  });
});
