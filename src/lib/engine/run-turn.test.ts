import { describe, it, expect } from 'vitest';
import { createDb } from '../db/client';
import { createConversation, addParticipants, getConversation, getMessages } from '../db/queries';
import { runTurn, ConversationNotRunningError } from './run-turn';
import { splitTurnStream } from './turn-protocol';
import type { ChatModel } from '../providers/types';

function fakeModel(text: string, inputTokens: number, outputTokens: number): ChatModel {
  return {
    streamResponse() {
      async function* gen() {
        yield text.slice(0, text.length / 2);
        yield text.slice(text.length / 2);
      }
      return { textStream: gen(), usage: Promise.resolve({ inputTokens, outputTokens }) };
    },
  };
}

async function collect(gen: AsyncGenerator<string>): Promise<{ visible: string }> {
  let raw = '';
  for await (const chunk of gen) raw += chunk;
  const { visible } = splitTurnStream(raw);
  return { visible };
}

describe('runTurn', () => {
  it('persists the assistant message and updates conversation cost', async () => {
    const db = createDb(':memory:');
    const conv = createConversation(db, { title: 'T', mode: 'freeform', budgetLimitUsd: 5 });
    const [a] = addParticipants(db, conv.id, [
      { position: 0, provider: 'anthropic', model: 'claude-sonnet-5', systemPrompt: null, displayName: 'A', color: '#f00' },
      { position: 1, provider: 'openai', model: 'gpt-5', systemPrompt: null, displayName: 'B', color: '#0f0' },
    ]);

    const { participant, chunks } = runTurn(db, conv.id, {
      getChatModel: () => fakeModel('hello there', 100, 200),
    });
    expect(participant.id).toBe(a.id);

    const { visible } = await collect(chunks);
    expect(visible).toBe('hello there');

    const messages = getMessages(db, conv.id);
    expect(messages).toHaveLength(1);
    expect(messages[0].participantId).toBe(a.id);
    expect(messages[0].inputTokens).toBe(100);
    expect(messages[0].outputTokens).toBe(200);

    const updated = getConversation(db, conv.id);
    expect(updated?.totalCostUsd).toBeGreaterThan(0);
    expect(updated?.status).toBe('running');
  });

  it('flips status to budget_paused once the cost reaches the limit', async () => {
    const db = createDb(':memory:');
    const conv = createConversation(db, { title: 'T', mode: 'freeform', budgetLimitUsd: 0.000001 });
    addParticipants(db, conv.id, [
      { position: 0, provider: 'anthropic', model: 'claude-sonnet-5', systemPrompt: null, displayName: 'A', color: '#f00' },
      { position: 1, provider: 'openai', model: 'gpt-5', systemPrompt: null, displayName: 'B', color: '#0f0' },
    ]);

    const { chunks } = runTurn(db, conv.id, { getChatModel: () => fakeModel('hi', 1_000_000, 1_000_000) });
    await collect(chunks);

    const updated = getConversation(db, conv.id);
    expect(updated?.status).toBe('budget_paused');
  });

  it('throws ConversationNotRunningError when the conversation is not running', () => {
    const db = createDb(':memory:');
    const conv = createConversation(db, { title: 'T', mode: 'freeform', budgetLimitUsd: 5 });
    addParticipants(db, conv.id, [
      { position: 0, provider: 'anthropic', model: 'claude-sonnet-5', systemPrompt: null, displayName: 'A', color: '#f00' },
    ]);
    db.prepare("UPDATE conversations SET status = 'paused' WHERE id = ?").run(conv.id);

    expect(() => runTurn(db, conv.id)).toThrow(ConversationNotRunningError);
  });

  it('throws TurnInProgressError when a turn is already in flight', async () => {
    const db = createDb(':memory:');
    const conv = createConversation(db, { title: 'T', mode: 'freeform', budgetLimitUsd: 5 });
    addParticipants(db, conv.id, [
      { position: 0, provider: 'anthropic', model: 'claude-sonnet-5', systemPrompt: null, displayName: 'A', color: '#f00' },
      { position: 1, provider: 'openai', model: 'gpt-5', systemPrompt: null, displayName: 'B', color: '#0f0' },
    ]);

    runTurn(db, conv.id, { getChatModel: () => fakeModel('test', 10, 10) });
    expect(() => runTurn(db, conv.id)).toThrow('A turn is already in progress');
  });
});
