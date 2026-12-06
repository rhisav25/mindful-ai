/**
 * Isolated-world side of the fetch bridge.
 *
 * Listens for the messages posted by inject.ts (MAIN world) and fans them out
 * to subscribers (the active provider adapter). Text is passed through in
 * memory only; subscribers must extract counts and must not persist it.
 */

export interface InterceptedFetch {
  url: string;
  method: string;
  requestText: string;
  responseText: string;
}

type Listener = (ev: InterceptedFetch) => void;

const listeners = new Set<Listener>();
let wired = false;

function handleMessage(event: MessageEvent): void {
  // Only trust messages from this same window (the page we're injected into).
  if (event.source !== window) return;
  const data = event.data;
  if (!data || data.source !== 'mindful-ai' || data.kind !== 'fetch') return;

  const ev: InterceptedFetch = {
    url: String(data.url ?? ''),
    method: String(data.method ?? 'GET'),
    requestText: String(data.requestText ?? ''),
    responseText: String(data.responseText ?? ''),
  };
  for (const l of listeners) {
    try {
      l(ev);
    } catch {
      /* one bad listener shouldn't break the rest */
    }
  }
}

/** Subscribe to intercepted fetches. Returns an unsubscribe function. */
export function onInterceptedFetch(listener: Listener): () => void {
  if (!wired) {
    window.addEventListener('message', handleMessage);
    wired = true;
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}
