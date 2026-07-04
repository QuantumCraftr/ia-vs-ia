import { describe, it, expect } from 'vitest';
import { evaluateBudget } from './budget';

describe('evaluateBudget', () => {
  it('is ok below the alert threshold', () => {
    expect(evaluateBudget(1, 10, 0.8).status).toBe('ok');
  });

  it('is alert at or above the alert threshold but below the limit', () => {
    expect(evaluateBudget(8, 10, 0.8).status).toBe('alert');
  });

  it('is budget_paused at or above the limit', () => {
    expect(evaluateBudget(10, 10, 0.8).status).toBe('budget_paused');
    expect(evaluateBudget(11, 10, 0.8).status).toBe('budget_paused');
  });

  it('reports the ratio spent', () => {
    expect(evaluateBudget(5, 10, 0.8).ratio).toBeCloseTo(0.5, 5);
  });
});
