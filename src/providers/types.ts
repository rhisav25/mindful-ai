/**
 * Provider extension point.
 *
 * A ProviderAdapter is a small module that knows how to detect prompts and
 * responses on one specific AI provider's web UI. Adapters are deliberately
 * dumb: they extract lengths / token counts and nothing else. No prompt or
 * response text ever leaves an adapter.
 *
 * Keep this interface stable (see SPEC.md §7). Everything else is detail.
 */

export interface RawUsageEvent {
  providerId: string;
  /** e.g. 'gpt-4o', 'claude-sonnet-5-5'. Optional; resolved downstream. */
  modelHint?: string;
  promptTokens?: number;
  responseTokens?: number;
  /** Fallback when tokens are unknown. */
  promptChars?: number;
  responseChars?: number;
  timestamp: number;
}

export interface ProviderAdapter {
  /** Stable id, e.g. 'chatgpt' | 'claude' | 'gemini' | 'perplexity'. */
  id: string;
  /** Human-readable label, e.g. 'ChatGPT'. */
  label: string;
  /** True if this adapter handles the given page URL. */
  matches(url: string): boolean;
  /**
   * Called once, after the content script loads on a matching page.
   * The adapter should wire up its observers / network hooks and invoke
   * `onEvent` whenever a prompt is sent or a response completes.
   *
   * Returns a cleanup function that detaches all listeners.
   */
  attach(onEvent: (e: RawUsageEvent) => void): () => void;
}
