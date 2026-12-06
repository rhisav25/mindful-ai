/**
 * Claude adapter (claude.ai).
 *
 * Hooks fetch for the chat completion endpoint and extracts sizes from the
 * request body and streamed response.
 */

import type { ProviderAdapter, RawUsageEvent } from '../types';
import { onInterceptedFetch } from '../../content/fetch-bridge';
import { rawEventFromFetch } from '../shared';

// e.g. /api/organizations/<org>/chat_conversations/<id>/completion
const ENDPOINT_RE = /\/api\/organizations\/[^/]+\/chat_conversations\/[^/]+\/completion/;

export const claudeAdapter: ProviderAdapter = {
  id: 'claude',
  label: 'Claude',
  matches(url: string): boolean {
    return new URL(url).hostname.endsWith('claude.ai');
  },
  attach(onEvent: (e: RawUsageEvent) => void): () => void {
    return onInterceptedFetch((ev) => {
      if (ev.method !== 'POST') return;
      if (!ENDPOINT_RE.test(ev.url)) return;
      const raw = rawEventFromFetch('claude', ev);
      if (raw) onEvent(raw);
    });
  },
};
