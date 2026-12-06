/**
 * Shared, defensive parsing helpers for fetch-based adapters.
 *
 * Provider APIs change often, so everything here is best-effort: if a value
 * can't be found, the helper returns undefined and the adapter omits it rather
 * than guessing. No text is ever returned to callers — only lengths/counts.
 */

import type { InterceptedFetch } from '../content/fetch-bridge';
import type { RawUsageEvent } from './types';

/** Try to pull a model id out of a JSON request body. */
export function extractModelHint(requestText: string): string | undefined {
  if (!requestText) return undefined;
  try {
    const json = JSON.parse(requestText);
    const model = json?.model ?? json?.model_slug ?? json?.modelName;
    return typeof model === 'string' ? model : undefined;
  } catch {
    // Fall back to a shallow regex if it isn't clean JSON.
    const m = requestText.match(/"model(?:_slug)?"\s*:\s*"([^"]+)"/);
    return m?.[1];
  }
}

/** Recursively collect the length of likely user-text fields in a request. */
export function estimatePromptChars(requestText: string): number | undefined {
  if (!requestText) return undefined;
  try {
    const json = JSON.parse(requestText);
    let chars = 0;

    const visitContent = (content: unknown): void => {
      if (typeof content === 'string') {
        chars += content.length;
      } else if (Array.isArray(content)) {
        for (const part of content) visitContent(part);
      } else if (content && typeof content === 'object') {
        const obj = content as Record<string, unknown>;
        if (typeof obj.text === 'string') chars += obj.text.length;
        else if (typeof obj.content !== 'undefined') visitContent(obj.content);
      }
    };

    // Common shapes: { messages: [{ role, content }] } or { prompt: "..." }.
    if (Array.isArray(json?.messages)) {
      for (const msg of json.messages) visitContent(msg?.content ?? msg);
    } else if (typeof json?.prompt === 'string') {
      chars += json.prompt.length;
    } else {
      visitContent(json);
    }

    return chars > 0 ? chars : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Estimate the number of characters of generated text in an SSE / JSON
 * response by summing text deltas. Handles the common OpenAI-style shapes and
 * falls back to a bounded raw length when structure isn't recognized.
 */
export function estimateResponseChars(responseText: string): number | undefined {
  if (!responseText) return undefined;

  const lines = responseText.split('\n');
  let chars = 0;
  let matched = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === '[DONE]') continue;

    try {
      const json = JSON.parse(payload);
      const delta =
        json?.choices?.[0]?.delta?.content ??
        json?.choices?.[0]?.text ??
        json?.delta?.text ??
        json?.message?.content ??
        json?.v ??
        null;
      if (typeof delta === 'string') {
        chars += delta.length;
        matched = true;
      }
    } catch {
      /* skip unparseable SSE frames */
    }
  }

  if (matched) return chars;
  // Not recognizably SSE: treat the whole body as a rough proxy, bounded.
  return Math.min(responseText.length, 50_000);
}

/** True if the given URL path matches any of the provided substrings. */
export function urlIncludesAny(url: string, needles: string[]): boolean {
  return needles.some((n) => url.includes(n));
}

/**
 * Build a RawUsageEvent from an intercepted fetch using the shared parsers.
 * Returns null if there's nothing meaningful to record.
 */
export function rawEventFromFetch(
  providerId: string,
  ev: InterceptedFetch,
): RawUsageEvent | null {
  const promptChars = estimatePromptChars(ev.requestText);
  const responseChars = estimateResponseChars(ev.responseText);
  if (!promptChars && !responseChars) return null;

  return {
    providerId,
    modelHint: extractModelHint(ev.requestText),
    promptChars,
    responseChars,
    timestamp: Date.now(),
  };
}
