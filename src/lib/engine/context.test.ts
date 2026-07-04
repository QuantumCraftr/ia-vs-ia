import { describe, it, expect } from 'vitest';
import { buildMessagesForParticipant, resolveSystemPrompt, DEFAULT_NEUTRAL_SYSTEM_PROMPT, INITIAL_MESSAGE } from './context';

describe('buildMessagesForParticipant', () => {
  it('marks the participant own messages as assistant and others as user', () => {
    const history = [
      { participantId: 'a', content: 'hi' },
      { participantId: 'b', content: 'hello' },
    ];
    expect(buildMessagesForParticipant('a', history)).toEqual([
      { role: 'assistant', content: 'hi' },
      { role: 'user', content: 'hello' },
    ]);
  });

  it('returns an initial message for empty history', () => {
    expect(buildMessagesForParticipant('a', [])).toEqual([
      { role: 'user', content: INITIAL_MESSAGE },
    ]);
  });
});

describe('resolveSystemPrompt', () => {
  it('returns the neutral fallback for null', () => {
    expect(resolveSystemPrompt(null)).toBe(DEFAULT_NEUTRAL_SYSTEM_PROMPT);
  });

  it('returns the neutral fallback for an empty/whitespace string', () => {
    expect(resolveSystemPrompt('   ')).toBe(DEFAULT_NEUTRAL_SYSTEM_PROMPT);
  });

  it('returns the given prompt when non-empty', () => {
    expect(resolveSystemPrompt('Be terse.')).toBe('Be terse.');
  });
});
