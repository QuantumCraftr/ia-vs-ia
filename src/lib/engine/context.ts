export const DEFAULT_NEUTRAL_SYSTEM_PROMPT =
  "Vous discutez avec une autre IA. R\u00e9pondez naturellement, dans la continuit\u00e9 de la conversation.";

export const INITIAL_MESSAGE =
  "Bonjour. Commencons notre discussion. Je te laisse la parole en premier.";

export interface HistoryMessage {
  participantId: string;
  content: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export function resolveSystemPrompt(systemPrompt: string | null): string {
  return systemPrompt && systemPrompt.trim().length > 0 ? systemPrompt : DEFAULT_NEUTRAL_SYSTEM_PROMPT;
}

export function buildMessagesForParticipant(participantId: string, history: HistoryMessage[]): ChatMessage[] {
  if (history.length === 0) {
    return [{ role: 'user', content: INITIAL_MESSAGE }];
  }
  return history.map((m) => ({
    role: m.participantId === participantId ? 'assistant' : 'user',
    content: m.content,
  }));
}
