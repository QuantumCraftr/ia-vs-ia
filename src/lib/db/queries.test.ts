import { describe, it, expect, beforeEach } from 'vitest';
import type Database from 'better-sqlite3';
import { createDb } from './client';
import {
  createConversation,
  addParticipants,
  getConversation,
  listConversations,
  getParticipants,
  getMessages,
  insertMessage,
  updateConversationCost,
  updateConversationStatus,
  updateBudgetLimit,
} from './queries';

describe('db queries', () => {
  let db: Database.Database;

  beforeEach(() => {
    db = createDb(':memory:');
  });

  it('creates a conversation with defaults', () => {
    const conv = createConversation(db, { title: 'Test', mode: 'freeform', budgetLimitUsd: 5 });
    expect(conv.id).toBeTruthy();
    expect(conv.status).toBe('running');
    expect(conv.alertThreshold).toBe(0.8);
    expect(conv.totalCostUsd).toBe(0);
  });

  it('adds participants and lists them ordered by position', () => {
    const conv = createConversation(db, { title: 'Test', mode: 'freeform', budgetLimitUsd: 5 });
    addParticipants(db, conv.id, [
      { position: 1, provider: 'openai', model: 'gpt-5', systemPrompt: null, displayName: 'B', color: '#00f' },
      { position: 0, provider: 'anthropic', model: 'claude-sonnet-5', systemPrompt: 'Be terse.', displayName: 'A', color: '#f00' },
    ]);
    const participants = getParticipants(db, conv.id);
    expect(participants.map((p) => p.displayName)).toEqual(['A', 'B']);
  });

  it('inserts a message and updates conversation cost/status', () => {
    const conv = createConversation(db, { title: 'Test', mode: 'freeform', budgetLimitUsd: 5 });
    const [participant] = addParticipants(db, conv.id, [
      { position: 0, provider: 'anthropic', model: 'claude-sonnet-5', systemPrompt: null, displayName: 'A', color: '#f00' },
    ]);
    insertMessage(db, {
      conversationId: conv.id,
      participantId: participant.id,
      role: 'assistant',
      content: 'hello',
      inputTokens: 10,
      outputTokens: 20,
      costUsd: 0.001,
    });
    updateConversationCost(db, conv.id, 0.001, 'running');
    const messages = getMessages(db, conv.id);
    const updated = getConversation(db, conv.id);
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toBe('hello');
    expect(updated?.totalCostUsd).toBe(0.001);
  });

  it('updates status and budget limit', () => {
    const conv = createConversation(db, { title: 'Test', mode: 'freeform', budgetLimitUsd: 5 });
    updateConversationStatus(db, conv.id, 'paused');
    updateBudgetLimit(db, conv.id, 10);
    const updated = getConversation(db, conv.id);
    expect(updated?.status).toBe('paused');
    expect(updated?.budgetLimitUsd).toBe(10);
  });

  it('lists conversations', () => {
    createConversation(db, { title: 'A', mode: 'freeform', budgetLimitUsd: 1 });
    createConversation(db, { title: 'B', mode: 'topic', topic: 'life', budgetLimitUsd: 1 });
    expect(listConversations(db)).toHaveLength(2);
  });
});
