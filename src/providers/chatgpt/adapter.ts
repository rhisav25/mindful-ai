/**
 * ChatGPT adapter (chat.openai.com, chatgpt.com).
 *
 * Hooks fetch for /backend-api/conversation and extracts prompt/response sizes
 * from the request body and SSE stream. Defensive: omits what it can't read.
 */

import type { ProviderAdapter, RawUsageEvent } from '../types';
import { onInterceptedFetch } from '../../content/fetch-bridge';
import { rawEventFromFetch, urlIncludesAny } from '../shared';

const ENDPOINTS = ['/backend-api/conversation', '/backend-api/f/conversation'];

export const chatgptAdapter: ProviderAdapter = {
  id: 'chatgpt',
  label: 'ChatGPT',
  matches(url: string): boolean {
    return /(^|\.)chatgpt\.com$/.test(new URL(url).hostname) || url.includes('chat.openai.com');
  },
  attach(onEvent: (e: RawUsageEvent) => void): () => void {
    return onInterceptedFetch((ev) => {
      if (ev.method !== 'POST') return;
      if (!urlIncludesAny(ev.url, ENDPOINTS)) return;
      const raw = rawEventFromFetch('chatgpt', ev);
      if (raw) onEvent(raw);
    });
  },
};
