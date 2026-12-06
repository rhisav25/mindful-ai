/**
 * Gemini adapter (gemini.google.com).
 *
 * Gemini's responses aren't easily read from a single fetch, so this adapter
 * observes the DOM instead. It watches for model-response nodes, waits for each
 * to stop growing (streaming finished), then estimates sizes from text length.
 *
 * Selectors are the fragile part of any DOM adapter; they're centralized here
 * and kept loose on purpose. If nothing matches, the adapter simply stays
 * quiet rather than guessing.
 */

import type { ProviderAdapter, RawUsageEvent } from '../types';

const USER_SELECTOR = 'user-query, [data-test-id="user-query"], user-query-content';
const MODEL_SELECTOR = 'model-response, [data-test-id="model-response"], message-content';

// How long a response node must stay unchanged before we consider it complete.
const SETTLE_MS = 1500;

export const geminiAdapter: ProviderAdapter = {
  id: 'gemini',
  label: 'Gemini',
  matches(url: string): boolean {
    return new URL(url).hostname === 'gemini.google.com';
  },
  attach(onEvent: (e: RawUsageEvent) => void): () => void {
    const processed = new WeakSet<Element>();
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();

    function lastUserChars(): number | undefined {
      const nodes = document.querySelectorAll(USER_SELECTOR);
      const last = nodes[nodes.length - 1];
      const len = last?.textContent?.trim().length;
      return len && len > 0 ? len : undefined;
    }

    function scheduleEmit(node: Element): void {
      const existing = timers.get(node);
      if (existing) clearTimeout(existing);
      timers.set(
        node,
        setTimeout(() => {
          timers.delete(node);
          if (processed.has(node)) return;
          const responseChars = node.textContent?.trim().length;
          if (!responseChars) return;
          processed.add(node);
          onEvent({
            providerId: 'gemini',
            modelHint: 'gemini',
            promptChars: lastUserChars(),
            responseChars,
            timestamp: Date.now(),
          });
        }, SETTLE_MS),
      );
    }

    function scan(root: ParentNode): void {
      root.querySelectorAll?.(MODEL_SELECTOR).forEach((node) => {
        if (!processed.has(node)) scheduleEmit(node);
      });
    }

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (n instanceof Element) scan(n);
        });
        // A character change inside an existing response resets its settle timer.
        if (m.type === 'characterData' || m.type === 'childList') {
          const el = (m.target as Node).parentElement?.closest(MODEL_SELECTOR);
          if (el && !processed.has(el)) scheduleEmit(el);
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    scan(document);

    return () => {
      observer.disconnect();
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  },
};
