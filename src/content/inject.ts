/**
 * MAIN-world injection: a defensive fetch interceptor.
 *
 * Content scripts run in an isolated world and cannot see the page's own
 * `window.fetch`. This script runs in the page's MAIN world (declared in the
 * manifest), patches fetch, and forwards a *bounded, text-only* summary of each
 * request/response to the isolated content script via window.postMessage.
 *
 * Privacy: this script never stores anything and never makes network calls. It
 * hands raw text to the isolated adapter, which immediately extracts counts and
 * discards the text. See SPEC.md §11, §14.
 */

const CHANNEL = 'mindful-ai';
// Cap how much text we read back so a huge response can't hang the page.
const MAX_BYTES = 2_000_000;

type FetchMessage = {
  source: typeof CHANNEL;
  kind: 'fetch';
  url: string;
  method: string;
  requestText: string;
  responseText: string;
};

function post(msg: FetchMessage): void {
  try {
    window.postMessage(msg, '*');
  } catch {
    /* ignore */
  }
}

async function safeText(res: Response): Promise<string> {
  try {
    const clone = res.clone();
    const reader = clone.body?.getReader();
    if (!reader) return await clone.text();

    const decoder = new TextDecoder();
    let out = '';
    let total = 0;
    // Read the stream so we also capture SSE responses.
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total <= MAX_BYTES) out += decoder.decode(value, { stream: true });
      }
    }
    return out;
  } catch {
    return '';
  }
}

function requestBodyToText(body: BodyInit | null | undefined): string {
  try {
    if (!body) return '';
    if (typeof body === 'string') return body;
    // Other body types (FormData, Blob, streams) are not parsed; omit.
    return '';
  } catch {
    return '';
  }
}

(function patchFetch() {
  if (typeof window === 'undefined') return;
  const w = window as Window & { __mindfulAiPatched?: boolean };
  if (w.__mindfulAiPatched) return;
  w.__mindfulAiPatched = true;

  const originalFetch = window.fetch;

  window.fetch = async function patchedFetch(
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> {
    const res = await originalFetch(input, init);

    try {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;
      const method = (init?.method || (input instanceof Request ? input.method : 'GET') || 'GET').toUpperCase();
      const requestText = requestBodyToText(init?.body);

      // Read the response asynchronously; never block the caller.
      void safeText(res).then((responseText) => {
        post({ source: CHANNEL, kind: 'fetch', url, method, requestText, responseText });
      });
    } catch {
      /* never let instrumentation break the page */
    }

    return res;
  };
})();
