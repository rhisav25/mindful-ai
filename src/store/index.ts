/**
 * Shared Zustand store for UI surfaces (popup, options, in-page widget).
 *
 * The background worker is the source of truth. This store mirrors the latest
 * StoredState, refreshes on demand, and stays in sync via broadcast messages.
 * Mutations go through the background and the store updates from the response.
 */

import { create } from 'zustand';
import type { Settings, StoredState } from './schema';
import { defaultState } from './schema';
import { onBroadcast, sendToBackground } from '../lib/messaging';

interface MindfulStore {
  state: StoredState;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  resetData: () => Promise<void>;
  exportData: () => Promise<string | null>;
  /** Begin listening for background broadcasts. Returns an unsubscribe fn. */
  subscribeToBackground: () => () => void;
}

export const useMindfulStore = create<MindfulStore>((set, get) => ({
  state: defaultState(),
  loading: true,
  error: null,

  async refresh() {
    const res = await sendToBackground({ type: 'get-state' });
    if (res.ok && 'state' in res) set({ state: res.state, loading: false, error: null });
    else set({ loading: false, error: res.ok ? null : res.error });
  },

  async updateSettings(patch) {
    const res = await sendToBackground({ type: 'update-settings', payload: patch });
    if (res.ok && 'state' in res) set({ state: res.state });
    else if (!res.ok) set({ error: res.error });
  },

  async resetData() {
    const res = await sendToBackground({ type: 'reset-data' });
    if (res.ok && 'state' in res) set({ state: res.state });
    else if (!res.ok) set({ error: res.error });
  },

  async exportData() {
    const res = await sendToBackground({ type: 'export-data' });
    if (res.ok && 'json' in res) return res.json;
    return null;
  },

  subscribeToBackground() {
    void get().refresh();
    return onBroadcast((msg) => set({ state: msg.payload }));
  },
}));
