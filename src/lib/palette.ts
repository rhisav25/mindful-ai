/**
 * Categorical colors for providers, assigned in a FIXED order (never cycled).
 * Validated colorblind-safe against a light surface (dataviz six-checks).
 * Color follows the entity, not its rank, so filtering never repaints a series.
 */

export const PROVIDER_COLORS: Record<string, string> = {
  chatgpt: '#2a78d6', // blue
  claude: '#eb6834', // orange
  gemini: '#1baf7a', // aqua
  perplexity: '#eda100', // yellow
  self: '#e87ba4', // magenta (extension overhead)
};

export const PROVIDER_ORDER = ['chatgpt', 'claude', 'gemini', 'perplexity', 'self'] as const;

export function providerColor(id: string): string {
  return PROVIDER_COLORS[id] ?? '#94a3b8';
}
