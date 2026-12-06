import { test, expect } from '@playwright/test';
import { rawEventFromFetch } from '../src/providers/shared';

/**
 * Smoke test: feed each fetch-based adapter's shared parser a representative
 * (synthetic) request/response and assert it produces a usable event. Replace
 * these inline fixtures with recorded real traffic under e2e/fixtures/ as the
 * provider APIs are observed, to catch regressions when their shapes change.
 */

test('chatgpt-style SSE yields prompt + response sizes', () => {
  const ev = rawEventFromFetch('chatgpt', {
    url: 'https://chatgpt.com/backend-api/conversation',
    method: 'POST',
    requestText: JSON.stringify({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: 'How does a heat pump work?' }],
    }),
    responseText: [
      'data: {"choices":[{"delta":{"content":"A heat pump "}}]}',
      'data: {"choices":[{"delta":{"content":"moves heat."}}]}',
      'data: [DONE]',
    ].join('\n'),
  });

  expect(ev).not.toBeNull();
  expect(ev!.modelHint).toBe('gpt-4o');
  expect(ev!.promptChars).toBeGreaterThan(0);
  expect(ev!.responseChars).toBe('A heat pump moves heat.'.length);
});

test('returns null when there is nothing to measure', () => {
  const ev = rawEventFromFetch('claude', {
    url: 'https://claude.ai/api/organizations/x/chat_conversations/y/completion',
    method: 'POST',
    requestText: '',
    responseText: '',
  });
  expect(ev).toBeNull();
});
