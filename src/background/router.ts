/**
 * Message routing for the background worker.
 *
 * Receives typed requests from content scripts and UI surfaces, mutates
 * storage, and broadcasts the new state so every open surface stays in sync.
 */

import type { RequestMessage, ResponseMessage } from '../lib/messaging';
import { broadcast } from '../lib/messaging';
import {
  applySelfActive,
  applyUsageEvent,
  exportJson,
  loadState,
  resetData,
  updateSettings,
} from './storage';
import type { StoredState } from '../store/schema';

function announce(state: StoredState): void {
  broadcast({ type: 'state-updated', payload: state });
}

async function handle(msg: RequestMessage): Promise<ResponseMessage> {
  switch (msg.type) {
    case 'usage-event': {
      const state = await applyUsageEvent(msg.payload);
      announce(state);
      return { ok: true, state };
    }
    case 'self-active': {
      const state = await applySelfActive(msg.minutes);
      announce(state);
      return { ok: true, state };
    }
    case 'get-state': {
      const state = await loadState();
      return { ok: true, state };
    }
    case 'update-settings': {
      const state = await updateSettings(msg.payload);
      announce(state);
      return { ok: true, state };
    }
    case 'reset-data': {
      const state = await resetData();
      announce(state);
      return { ok: true, state };
    }
    case 'export-data': {
      const json = await exportJson();
      return { ok: true, json };
    }
    default:
      return { ok: false, error: 'Unknown message type' };
  }
}

/** Register the single runtime.onMessage listener. */
export function registerRouter(): void {
  chrome.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse) => {
    // Ignore our own broadcasts.
    if (!msg || typeof msg !== 'object' || !('type' in msg)) return false;
    const type = (msg as { type: string }).type;
    if (type === 'state-updated') return false;

    handle(msg as RequestMessage)
      .then(sendResponse)
      .catch((err) =>
        sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      );
    return true; // keep the message channel open for the async response
  });
}
