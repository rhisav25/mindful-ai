/**
 * Typed storage schema + migrations.
 *
 * All persisted state lives under a single namespaced key in
 * chrome.storage.local. Bump CURRENT_SCHEMA_VERSION and add a migration step
 * whenever the shape changes. See SPEC.md §10.
 */

import type { UsageEstimate } from '../estimator';
import { emptyEstimate } from '../estimator';
import { DEFAULT_CHARACTER_ID } from '../characters';
import { PROVIDER_IDS } from '../providers';

export const STORAGE_KEY = 'mindful-ai:v1';
export const CURRENT_SCHEMA_VERSION = 1 as const;

/** Keep this many days of raw events (ring buffer). */
export const EVENT_RETENTION_DAYS = 30;
/** Hard cap on stored events as a safety net against unbounded growth. */
export const MAX_EVENTS = 5000;

export interface Settings {
  activeCharacterId: string;
  dailyBudget: { energyWh: number };
  enabledProviders: Record<string, boolean>;
  widgetPosition: { x: number; y: number } | null;
  widgetCollapsed: boolean;
}

export interface UsageEventRecord {
  id: string;
  providerId: string;
  modelHint?: string;
  promptTokens: number;
  responseTokens: number;
  estimate: UsageEstimate;
  timestamp: number;
}

export interface Totals {
  today: UsageEstimate & { dateKey: string };
  week: UsageEstimate & { weekKey: string };
  allTime: UsageEstimate;
}

export interface StoredState {
  schemaVersion: typeof CURRENT_SCHEMA_VERSION;
  settings: Settings;
  events: UsageEventRecord[];
  totals: Totals;
}

/** Default daily energy budget (Wh). Roughly a handful of long chats. */
export const DEFAULT_DAILY_BUDGET_WH = 50;

export function defaultSettings(): Settings {
  const enabledProviders: Record<string, boolean> = {};
  for (const id of PROVIDER_IDS) enabledProviders[id] = true;
  return {
    activeCharacterId: DEFAULT_CHARACTER_ID,
    dailyBudget: { energyWh: DEFAULT_DAILY_BUDGET_WH },
    enabledProviders,
    widgetPosition: null,
    widgetCollapsed: false,
  };
}

/** ISO date key in local time, e.g. '2026-12-06'. */
export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** ISO week key, e.g. '2026-W49'. */
export function weekKey(d: Date = new Date()): string {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (date.getUTCDay() + 6) % 7; // Monday = 0
  date.setUTCDate(date.getUTCDate() - dayNum + 3); // nearest Thursday
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(
      ((date.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7,
    );
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function defaultTotals(now: Date = new Date()): Totals {
  return {
    today: { ...emptyEstimate(), dateKey: dateKey(now) },
    week: { ...emptyEstimate(), weekKey: weekKey(now) },
    allTime: emptyEstimate(),
  };
}

export function defaultState(now: Date = new Date()): StoredState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings: defaultSettings(),
    events: [],
    totals: defaultTotals(now),
  };
}

/**
 * Migrate an unknown persisted blob up to the current schema version. Always
 * returns a valid StoredState; falls back to defaults for anything missing.
 */
export function migrate(raw: unknown): StoredState {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;

  const data = raw as Partial<StoredState> & { schemaVersion?: number };

  // v0 / unknown -> v1: shallow-merge known fields onto defaults.
  const settings: Settings = {
    ...base.settings,
    ...(data.settings ?? {}),
    dailyBudget: { ...base.settings.dailyBudget, ...(data.settings?.dailyBudget ?? {}) },
    enabledProviders: {
      ...base.settings.enabledProviders,
      ...(data.settings?.enabledProviders ?? {}),
    },
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    settings,
    events: Array.isArray(data.events) ? data.events : base.events,
    totals: data.totals ? { ...base.totals, ...data.totals } : base.totals,
  };
}
