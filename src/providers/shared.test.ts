import { describe, it, expect } from 'vitest';
import { extractModelHint, estimatePromptChars, estimateResponseChars } from './shared';

describe('extractModelHint', () => {
  it('reads a model field from JSON', () => {
    expect(extractModelHint('{"model":"gpt-4o","messages":[]}')).toBe('gpt-4o');
    expect(extractModelHint('{"model_slug":"claude-opus"}')).toBe('claude-opus');
  });
  it('falls back to regex for messy bodies', () => {
    expect(extractModelHint('garbage "model":"gemini-pro" more')).toBe('gemini-pro');
  });
  it('returns undefined when absent', () => {
    expect(extractModelHint('{"messages":[]}')).toBeUndefined();
    expect(extractModelHint('')).toBeUndefined();
  });
});

describe('estimatePromptChars', () => {
  it('sums message content length', () => {
    const body = JSON.stringify({ messages: [{ role: 'user', content: 'hello' }] });
    expect(estimatePromptChars(body)).toBe(5);
  });
  it('handles content parts arrays', () => {
    const body = JSON.stringify({
      messages: [{ role: 'user', content: [{ type: 'text', text: 'abcd' }] }],
    });
    expect(estimatePromptChars(body)).toBe(4);
  });
  it('handles a plain prompt field', () => {
    expect(estimatePromptChars('{"prompt":"abc"}')).toBe(3);
  });
});

describe('estimateResponseChars', () => {
  it('sums OpenAI-style SSE deltas', () => {
    const sse = [
      'data: {"choices":[{"delta":{"content":"Hel"}}]}',
      'data: {"choices":[{"delta":{"content":"lo"}}]}',
      'data: [DONE]',
    ].join('\n');
    expect(estimateResponseChars(sse)).toBe(5);
  });
  it('falls back to bounded raw length for unknown shapes', () => {
    expect(estimateResponseChars('plain text body')).toBe('plain text body'.length);
  });
});
