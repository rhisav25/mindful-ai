/**
 * Perplexity adapter (perplexity.ai).
 *
 * Hooks fetch for the ask endpoint and extracts sizes from the request body
 * and streamed response.
 */

import type { ProviderAdapter, RawUsageEvent } from '../types';
import { onInterceptedFetch } from '../../content/fetch-bridge';
import { rawEventFromFetch, urlIncludesAny } from '../shared';

const ENDPOINTS = ['/rest/sse/perplexity_ask', '/rest/sse/perplexity'];

export const perplexityAdapter: ProviderAdapter = {
  id: 'perplexity',
  label: 'Perplexity',
  matches(url: string): boolean {
    return new URL(url).hostname.endsWith('perplexity.ai');
  },
  attach(onEvent: (e: RawUsageEvent) => void): () => void {
    return onInterceptedFetch((ev) => {
      if (!urlIncludesAny(ev.url, ENDPOINTS)) return;
      const raw = rawEventFromFetch('perplexity', ev);
      if (raw) onEvent(raw);
    });
  },
};
