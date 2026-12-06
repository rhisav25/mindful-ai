/**
 * Typed wrappers around chrome.runtime messaging.
 *
 * One discriminated union describes every message in the app. Content scripts
 * and UI surfaces talk to the background worker through these helpers so the
 * payloads stay type-checked end to end.
 */

import type { RawUsageEvent } from '../providers/types';
import type { Settings, StoredState } from '../store/schema';

/** Messages sent TO the background worker. */
export type RequestMessage =
  | { type: 'usage-event'; payload: RawUsageEvent }
  | { type: 'self-active'; minutes: number }
  | { type: 'get-state' }
  | { type: 'update-settings'; payload: Partial<Settings> }
  | { type: 'reset-data' }
  | { type: 'export-data' };

/** Responses returned by the background worker. */
export type ResponseMessage =
  | { ok: true; state: StoredState }
  | { ok: true; json: string }
  | { ok: true }
  | { ok: false; error: string };

/** Broadcast message pushed FROM the background worker to all surfaces. */
export type BroadcastMessage = { type: 'state-updated'; payload: StoredState };

/** Send a typed request to the background worker and await its response. */
export async function sendToBackground(msg: RequestMessage): Promise<ResponseMessage> {
  try {
    return (await chrome.runtime.sendMessage(msg)) as ResponseMessage;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** Subscribe to broadcast state updates. Returns an unsubscribe function. */
export function onBroadcast(handler: (msg: BroadcastMessage) => void): () => void {
  const listener = (msg: unknown) => {
    if (msg && typeof msg === 'object' && (msg as BroadcastMessage).type === 'state-updated') {
      handler(msg as BroadcastMessage);
    }
  };
  chrome.runtime.onMessage.addListener(listener);
  return () => chrome.runtime.onMessage.removeListener(listener);
}

/** Broadcast a state update to any open surfaces (best-effort). */
export function broadcast(msg: BroadcastMessage): void {
  chrome.runtime.sendMessage(msg).catch(() => {
    /* no listeners open; ignore */
  });
}
