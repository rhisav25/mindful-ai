import { describe, it, expect } from 'vitest';
import { estimateTokensFromChars, estimateTokensFromText } from './tokens';

describe('token estimators', () => {
  it('uses ~4 chars per token', () => {
    expect(estimateTokensFromChars(400)).toBe(100);
  });
  it('never returns fewer than 1 token for non-empty text', () => {
    expect(estimateTokensFromChars(1)).toBe(1);
    expect(estimateTokensFromText('hi')).toBe(1);
  });
  it('returns 0 for empty / invalid input', () => {
    expect(estimateTokensFromChars(0)).toBe(0);
    expect(estimateTokensFromChars(-5)).toBe(0);
    expect(estimateTokensFromText('')).toBe(0);
    expect(estimateTokensFromText(null)).toBe(0);
  });
});
