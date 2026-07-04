import { describe, it, expect } from 'vitest';
import { calculateCost } from './pricing';

describe('calculateCost', () => {
  it('computes cost from a known model rate', () => {
    const cost = calculateCost('anthropic', 'claude-sonnet-4-20250514', 1_000_000, 1_000_000);
    expect(cost).toBeCloseTo(18, 5);
  });

  it('falls back to a default rate for unknown models', () => {
    const cost = calculateCost('openrouter', 'some/unlisted-model', 1_000_000, 1_000_000);
    expect(cost).toBeGreaterThan(0);
  });

  it('returns 0 for 0 tokens', () => {
    expect(calculateCost('anthropic', 'claude-sonnet-4-20250514', 0, 0)).toBe(0);
  });
});
