import { describe, it, expect } from 'vitest';
import { getChatModel } from './index';

describe('getChatModel', () => {
  it('returns a ChatModel for each known provider', () => {
    expect(getChatModel('anthropic', 'claude-sonnet-5')).toHaveProperty('streamResponse');
    expect(getChatModel('openai', 'gpt-5')).toHaveProperty('streamResponse');
    expect(getChatModel('google', 'gemini-2.5-pro')).toHaveProperty('streamResponse');
    expect(getChatModel('openrouter', 'some/model')).toHaveProperty('streamResponse');
  });

  it('throws for an unknown provider', () => {
    // @ts-expect-error testing invalid input
    expect(() => getChatModel('unknown', 'model')).toThrow();
  });
});
