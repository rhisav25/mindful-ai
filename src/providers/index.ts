/**
 * Provider registry.
 *
 * To add a provider: implement a ProviderAdapter, import it here, add it to
 * PROVIDERS, and add its host(s) to manifest.json (host_permissions +
 * content_scripts matches). The rest of the app is provider-agnostic.
 */

import type { ProviderAdapter } from './types';
import { chatgptAdapter } from './chatgpt/adapter';
import { claudeAdapter } from './claude/adapter';
import { geminiAdapter } from './gemini/adapter';
import { perplexityAdapter } from './perplexity/adapter';

export const PROVIDERS: ProviderAdapter[] = [
  chatgptAdapter,
  claudeAdapter,
  geminiAdapter,
  perplexityAdapter,
];

/** All provider ids, used for default settings. */
export const PROVIDER_IDS = PROVIDERS.map((p) => p.id);

/** Find the adapter that handles a given page URL, if any. */
export function findAdapterForUrl(url: string): ProviderAdapter | undefined {
  return PROVIDERS.find((p) => {
    try {
      return p.matches(url);
    } catch {
      return false;
    }
  });
}

export function getProviderLabel(id: string): string {
  return PROVIDERS.find((p) => p.id === id)?.label ?? id;
}

export * from './types';
