import type Database from 'better-sqlite3';
import { pickNextParticipant } from './turn-selector';
import { buildMessagesForParticipant, resolveSystemPrompt } from './context';
import { calculateCost } from './pricing';
import { evaluateBudget } from './budget';
import { encodeTurnMeta } from './turn-protocol';
import { getChatModel as defaultGetChatModel } from '../providers';
import type { ChatModel, ProviderId } from '../providers/types';
import { getConversation, getParticipants, getMessages, insertMessage, updateConversationCost, type ParticipantRow } from '../db/queries';

export class ConversationNotRunningError extends Error {
  constructor(conversationId: string) {
    super(`Conversation ${conversationId} is not running`);
  }
}

export class TurnInProgressError extends Error {
  constructor(conversationId: string) {
    super(`A turn is already in progress for conversation ${conversationId}`);
  }
}

export interface RunTurnDeps {
  getChatModel?: (provider: ProviderId, modelId: string) => ChatModel;
}

export interface RunTurnResult {
  participant: ParticipantRow;
  chunks: AsyncGenerator<string>;
}

// Guards against two overlapping turns for the same conversation within this process
// (e.g. a double-click on Start, or two tabs open on the same conversation). This is a
// single-process lock, not a distributed one, but that matches the local single-user
// scope of this app; a real multi-instance deployment would need a DB-backed claim.
const turnsInFlight = new Set<string>();

export function runTurn(db: Database.Database, conversationId: string, deps: RunTurnDeps = {}): RunTurnResult {
  const getChatModel = deps.getChatModel ?? defaultGetChatModel;

  const conversation = getConversation(db, conversationId);
  if (!conversation || conversation.status !== 'running') {
    throw new ConversationNotRunningError(conversationId);
  }
  if (turnsInFlight.has(conversationId)) {
    throw new TurnInProgressError(conversationId);
  }

  const participants = getParticipants(db, conversationId);
  const history = getMessages(db, conversationId);
  const next = pickNextParticipant(participants, history);
  const contextMessages = buildMessagesForParticipant(next.id, history);
  const systemPrompt = resolveSystemPrompt(next.systemPrompt);

  const { totalCostUsd, budgetLimitUsd, alertThreshold, status } = conversation;
  const providerLabel = `${next.provider}:${next.model}`;

  turnsInFlight.add(conversationId);

  async function* generate(): AsyncGenerator<string> {
    try {
      let model: ChatModel;
      try {
        model = getChatModel(next.provider as ProviderId, next.model);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[turn] getChatModel failed for ${providerLabel}:`, msg);
        yield encodeTurnMeta({ ok: false, error: `Fournisseur inconnu (${providerLabel}): ${msg}` });
        return;
      }

      let textStream: AsyncIterable<string>;
      let usage: PromiseLike<{ inputTokens: number; outputTokens: number }>;
      try {
        const result = model.streamResponse({ systemPrompt, messages: contextMessages });
        textStream = result.textStream;
        usage = result.usage;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[turn] streamResponse failed for ${providerLabel}:`, msg);
        yield encodeTurnMeta({ ok: false, error: `Erreur stream ${providerLabel}: ${msg}` });
        return;
      }

      let fullText = '';
      try {
        for await (const chunk of textStream) {
          fullText += chunk;
          yield chunk;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[turn] Provider error (${providerLabel}):`, msg);
        yield encodeTurnMeta({ ok: false, error: `Erreur API ${providerLabel}: ${msg}` });
        return;
      }

      if (!fullText.trim()) {
        console.warn(`[turn] Empty response from ${providerLabel}`);
        yield encodeTurnMeta({ ok: false, error: `${next.displayName} n'a rien repondu` });
        return;
      }

      try {
        const { inputTokens, outputTokens } = await usage;
        const cost = calculateCost(next.provider, next.model, inputTokens, outputTokens);
        insertMessage(db, {
          conversationId,
          participantId: next.id,
          role: 'assistant',
          content: fullText,
          inputTokens,
          outputTokens,
          costUsd: cost,
        });
        const newTotal = totalCostUsd + cost;

        // Re-read status right before writing: the stream above may have taken many
        // seconds, during which the user could have paused/stopped the conversation.
        // Only a still-'running' conversation can be flipped to 'budget_paused' here;
        // a manually paused/stopped conversation must stay that way.
        const statusNow = getConversation(db, conversationId)?.status ?? status;
        let nextStatus = statusNow;
        if (statusNow === 'running') {
          const { status: budgetStatus } = evaluateBudget(newTotal, budgetLimitUsd, alertThreshold);
          nextStatus = budgetStatus === 'budget_paused' ? 'budget_paused' : 'running';
        }
        updateConversationCost(db, conversationId, newTotal, nextStatus);
        yield encodeTurnMeta({ ok: true, totalCostUsd: newTotal, status: nextStatus });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[turn] DB write error:`, msg);
        yield encodeTurnMeta({ ok: false, error: `Echec d'enregistrement du message: ${msg}` });
      }
    } finally {
      turnsInFlight.delete(conversationId);
    }
  }

  return { participant: next, chunks: generate() };
}
