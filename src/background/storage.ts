/**
 * Storage helpers for the background worker.
 *
 * This is the single place that reads from and writes to chrome.storage.local.
 * It normalizes raw events, runs them through the Estimator, keeps a ring
 * buffer of recent events, and maintains running totals (including the
 * extension's own overhead as a dedicated "self" bucket).
 */

import {
  type StoredState,
  type Settings,
  type UsageEventRecord,
  STORAGE_KEY,
  EVENT_RETENTION_DAYS,
  MAX_EVENTS,
  defaultState,
  defaultTotals,
  migrate,
  dateKey,
  weekKey,
} from '../store/schema';
import {
  type NormalizedUsageEvent,
  type UsageEstimate,
  addEstimates,
  defaultEstimator,
  emptyEstimate,
} from '../estimator';
import { selfActiveOverhead, selfEventOverhead } from '../estimator/self';
import { estimateTokensFromChars } from '../lib/tokens';
import type { RawUsageEvent } from '../providers/types';

export const SELF_PROVIDER_ID = 'self';

let cache: StoredState | null = null;

/** Load state, running migrations. Cached in memory for the worker's lifetime. */
export async function loadState(): Promise<StoredState> {
  if (cache) return cache;
  const got = await chrome.storage.local.get(STORAGE_KEY);
  cache = migrate(got[STORAGE_KEY]);
  return cache;
}

async function saveState(state: StoredState): Promise<void> {
  cache = state;
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Fill in token counts from chars when the adapter couldn't read real tokens. */
function normalize(raw: RawUsageEvent): NormalizedUsageEvent {
  const promptTokens = raw.promptTokens ?? estimateTokensFromChars(raw.promptChars ?? 0);
  const responseTokens = raw.responseTokens ?? estimateTokensFromChars(raw.responseChars ?? 0);
  return {
    providerId: raw.providerId,
    modelHint: raw.modelHint,
    promptTokens,
    responseTokens,
    timestamp: raw.timestamp || Date.now(),
  };
}

/** Prune events older than the retention window and cap total count. */
function prune(events: UsageEventRecord[]): UsageEventRecord[] {
  const cutoff = Date.now() - EVENT_RETENTION_DAYS * 86400000;
  let kept = events.filter((e) => e.timestamp >= cutoff);
  if (kept.length > MAX_EVENTS) kept = kept.slice(kept.length - MAX_EVENTS);
  return kept;
}

/** Recompute today/week totals from retained events; accumulate all-time. */
function recomputeTotals(state: StoredState, now: Date): void {
  const today = dateKey(now);
  const week = weekKey(now);

  let todayEst: UsageEstimate = emptyEstimate();
  let weekEst: UsageEstimate = emptyEstimate();

  for (const ev of state.events) {
    const d = new Date(ev.timestamp);
    if (dateKey(d) === today) todayEst = addEstimates(todayEst, ev.estimate);
    if (weekKey(d) === week) weekEst = addEstimates(weekEst, ev.estimate);
  }

  state.totals.today = { ...todayEst, dateKey: today };
  state.totals.week = { ...weekEst, weekKey: week };
  // all-time is accumulated in appendRecord, not recomputed (survives pruning).
}

function appendRecord(state: StoredState, record: UsageEventRecord): void {
  state.events.push(record);
  state.totals.allTime = addEstimates(state.totals.allTime, record.estimate);
}

/**
 * Apply a raw usage event: estimate it, store it, add our own per-event
 * overhead as a separate "self" record, then recompute totals.
 */
export async function applyUsageEvent(raw: RawUsageEvent): Promise<StoredState> {
  const state = await loadState();
  const now = new Date();

  const norm = normalize(raw);
  const estimate = defaultEstimator.estimate(norm);

  appendRecord(state, {
    id: makeId(),
    providerId: norm.providerId,
    modelHint: norm.modelHint,
    promptTokens: norm.promptTokens,
    responseTokens: norm.responseTokens,
    estimate,
    timestamp: norm.timestamp,
  });

  // Self-aware accounting: the cost of handling this event.
  appendRecord(state, {
    id: makeId(),
    providerId: SELF_PROVIDER_ID,
    promptTokens: 0,
    responseTokens: 0,
    estimate: selfEventOverhead(),
    timestamp: now.getTime(),
  });

  state.events = prune(state.events);
  recomputeTotals(state, now);
  await saveState(state);
  return state;
}

/** Record the extension's own active-runtime overhead. */
export async function applySelfActive(minutes: number): Promise<StoredState> {
  const state = await loadState();
  const now = new Date();
  appendRecord(state, {
    id: makeId(),
    providerId: SELF_PROVIDER_ID,
    promptTokens: 0,
    responseTokens: 0,
    estimate: selfActiveOverhead(minutes),
    timestamp: now.getTime(),
  });
  state.events = prune(state.events);
  recomputeTotals(state, now);
  await saveState(state);
  return state;
}

export async function updateSettings(patch: Partial<Settings>): Promise<StoredState> {
  const state = await loadState();
  state.settings = {
    ...state.settings,
    ...patch,
    dailyBudget: { ...state.settings.dailyBudget, ...(patch.dailyBudget ?? {}) },
    enabledProviders: {
      ...state.settings.enabledProviders,
      ...(patch.enabledProviders ?? {}),
    },
  };
  await saveState(state);
  return state;
}

/** Wipe all data back to defaults (keeps nothing). */
export async function resetData(): Promise<StoredState> {
  const fresh = defaultState();
  await saveState(fresh);
  return fresh;
}

/** Roll today/week buckets over if the date changed since last write. */
export async function rolloverIfNeeded(): Promise<StoredState> {
  const state = await loadState();
  const now = new Date();
  if (state.totals.today.dateKey !== dateKey(now) || state.totals.week.weekKey !== weekKey(now)) {
    if (
      state.totals.today.dateKey !== dateKey(now) &&
      state.totals.week.weekKey !== weekKey(now) &&
      state.events.length === 0
    ) {
      state.totals = defaultTotals(now);
    }
    recomputeTotals(state, now);
    await saveState(state);
  }
  return state;
}

/** Serialize the full state as pretty JSON for export. */
export async function exportJson(): Promise<string> {
  const state = await loadState();
  return JSON.stringify(state, null, 2);
}
