export interface SelectableParticipant {
  id: string;
  position: number;
}

export interface SelectableMessage {
  participantId: string;
}

export function pickNextParticipant<P extends SelectableParticipant>(participants: P[], messages: SelectableMessage[]): P {
  const sorted = [...participants].sort((a, b) => a.position - b.position);
  if (messages.length === 0) return sorted[0];

  const lastParticipantId = messages[messages.length - 1].participantId;
  const lastIndex = sorted.findIndex((p) => p.id === lastParticipantId);
  const nextIndex = (lastIndex + 1) % sorted.length;
  return sorted[nextIndex];
}
