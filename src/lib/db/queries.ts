import type Database from 'better-sqlite3';
import { randomUUID } from 'node:crypto';

export interface ConversationRow {
  id: string;
  title: string;
  mode: 'freeform' | 'topic';
  topic: string | null;
  status: string;
  budgetLimitUsd: number;
  alertThreshold: number;
  totalCostUsd: number;
  createdAt: string;
}

export interface ParticipantRow {
  id: string;
  conversationId: string;
  position: number;
  provider: string;
  model: string;
  systemPrompt: string | null;
  displayName: string;
  color: string;
}

export interface MessageRow {
  id: string;
  conversationId: string;
  participantId: string;
  role: string;
  content: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  createdAt: string;
}

function mapConversation(row: any): ConversationRow {
  return {
    id: row.id,
    title: row.title,
    mode: row.mode,
    topic: row.topic,
    status: row.status,
    budgetLimitUsd: row.budget_limit_usd,
    alertThreshold: row.alert_threshold,
    totalCostUsd: row.total_cost_usd,
    createdAt: row.created_at,
  };
}

function mapParticipant(row: any): ParticipantRow {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    position: row.position,
    provider: row.provider,
    model: row.model,
    systemPrompt: row.system_prompt,
    displayName: row.display_name,
    color: row.color,
  };
}

function mapMessage(row: any): MessageRow {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    participantId: row.participant_id,
    role: row.role,
    content: row.content,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    costUsd: row.cost_usd,
    createdAt: row.created_at,
  };
}

export function createConversation(
  db: Database.Database,
  input: { title: string; mode: 'freeform' | 'topic'; topic?: string | null; budgetLimitUsd: number; alertThreshold?: number }
): ConversationRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO conversations (id, title, mode, topic, status, budget_limit_usd, alert_threshold, total_cost_usd)
     VALUES (?, ?, ?, ?, 'running', ?, ?, 0)`
  ).run(id, input.title, input.mode, input.topic ?? null, input.budgetLimitUsd, input.alertThreshold ?? 0.8);
  return getConversation(db, id)!;
}

export function addParticipants(
  db: Database.Database,
  conversationId: string,
  participants: { position: number; provider: string; model: string; systemPrompt: string | null; displayName: string; color: string }[]
): ParticipantRow[] {
  const insert = db.prepare(
    `INSERT INTO participants (id, conversation_id, position, provider, model, system_prompt, display_name, color)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  for (const p of participants) {
    insert.run(randomUUID(), conversationId, p.position, p.provider, p.model, p.systemPrompt, p.displayName, p.color);
  }
  return getParticipants(db, conversationId);
}

export function getConversation(db: Database.Database, id: string): ConversationRow | undefined {
  const row = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
  return row ? mapConversation(row) : undefined;
}

export function listConversations(db: Database.Database): ConversationRow[] {
  return (db.prepare('SELECT * FROM conversations ORDER BY created_at DESC').all() as any[]).map(mapConversation);
}

export function getParticipants(db: Database.Database, conversationId: string): ParticipantRow[] {
  return (
    db.prepare('SELECT * FROM participants WHERE conversation_id = ? ORDER BY position ASC').all(conversationId) as any[]
  ).map(mapParticipant);
}

export function getMessages(db: Database.Database, conversationId: string): MessageRow[] {
  return (
    db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC').all(conversationId) as any[]
  ).map(mapMessage);
}

export function insertMessage(
  db: Database.Database,
  input: { conversationId: string; participantId: string; role: string; content: string; inputTokens: number; outputTokens: number; costUsd: number }
): MessageRow {
  const id = randomUUID();
  db.prepare(
    `INSERT INTO messages (id, conversation_id, participant_id, role, content, input_tokens, output_tokens, cost_usd)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, input.conversationId, input.participantId, input.role, input.content, input.inputTokens, input.outputTokens, input.costUsd);
  return mapMessage(db.prepare('SELECT * FROM messages WHERE id = ?').get(id));
}

export function updateConversationCost(db: Database.Database, conversationId: string, totalCostUsd: number, status: string): void {
  db.prepare('UPDATE conversations SET total_cost_usd = ?, status = ? WHERE id = ?').run(totalCostUsd, status, conversationId);
}

export function updateConversationStatus(db: Database.Database, conversationId: string, status: string): void {
  db.prepare('UPDATE conversations SET status = ? WHERE id = ?').run(status, conversationId);
}

export function updateBudgetLimit(db: Database.Database, conversationId: string, budgetLimitUsd: number): void {
  db.prepare('UPDATE conversations SET budget_limit_usd = ? WHERE id = ?').run(budgetLimitUsd, conversationId);
}
