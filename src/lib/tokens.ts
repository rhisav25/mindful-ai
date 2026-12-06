/**
 * Cheap, dependency-free token estimators.
 *
 * These are intentionally approximate. They are only used as a fallback when a
 * provider adapter cannot read real token counts from the page. The ~4
 * characters-per-token heuristic is a widely used rule of thumb for English
 * text with OpenAI-style BPE tokenizers.
 */

const CHARS_PER_TOKEN = 4;

/** Estimate the number of tokens in a string from its character length. */
export function estimateTokensFromChars(chars: number): number {
  if (!Number.isFinite(chars) || chars <= 0) return 0;
  return Math.max(1, Math.round(chars / CHARS_PER_TOKEN));
}

/** Convenience wrapper that estimates tokens directly from a piece of text. */
export function estimateTokensFromText(text: string | undefined | null): number {
  if (!text) return 0;
  return estimateTokensFromChars(text.length);
}
