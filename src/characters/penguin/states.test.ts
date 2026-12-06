import { describe, it, expect } from 'vitest';
import { penguinMoodFor, penguinCaption, PENGUIN_THRESHOLDS } from './states';

describe('penguin mood state machine', () => {
  it('is happy below the worried threshold', () => {
    expect(penguinMoodFor(0)).toBe('happy');
    expect(penguinMoodFor(PENGUIN_THRESHOLDS.worried - 0.01)).toBe('happy');
  });
  it('is worried between thresholds', () => {
    expect(penguinMoodFor(PENGUIN_THRESHOLDS.worried)).toBe('worried');
    expect(penguinMoodFor(PENGUIN_THRESHOLDS.sad - 0.01)).toBe('worried');
  });
  it('is sad at or above the sad threshold', () => {
    expect(penguinMoodFor(PENGUIN_THRESHOLDS.sad)).toBe('sad');
    expect(penguinMoodFor(2)).toBe('sad');
  });
  it('clamps invalid input to happy', () => {
    expect(penguinMoodFor(-1)).toBe('happy');
    expect(penguinMoodFor(NaN)).toBe('happy');
  });
  it('has a caption for every mood', () => {
    expect(penguinCaption('happy')).toBeTruthy();
    expect(penguinCaption('worried')).toBeTruthy();
    expect(penguinCaption('sad')).toBeTruthy();
  });
});
