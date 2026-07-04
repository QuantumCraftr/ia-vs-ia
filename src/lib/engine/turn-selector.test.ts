import { describe, it, expect } from 'vitest';
import { pickNextParticipant } from './turn-selector';

const participants = [
  { id: 'a', position: 0 },
  { id: 'b', position: 1 },
];

describe('pickNextParticipant', () => {
  it('picks the first participant (by position) when there is no history', () => {
    expect(pickNextParticipant(participants, [])).toEqual({ id: 'a', position: 0 });
  });

  it('picks the next participant after the last speaker', () => {
    expect(pickNextParticipant(participants, [{ participantId: 'a' }])).toEqual({ id: 'b', position: 1 });
  });

  it('wraps around to the first participant after the last one', () => {
    expect(pickNextParticipant(participants, [{ participantId: 'a' }, { participantId: 'b' }])).toEqual({ id: 'a', position: 0 });
  });

  it('sorts participants by position regardless of input order', () => {
    const shuffled = [participants[1], participants[0]];
    expect(pickNextParticipant(shuffled, [])).toEqual({ id: 'a', position: 0 });
  });
});
