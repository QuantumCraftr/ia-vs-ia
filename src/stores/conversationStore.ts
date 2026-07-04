import { create } from 'zustand';
import { splitTurnStream } from '@/lib/engine/turn-protocol';

export interface Bubble {
  id: string;
  participantId: string;
  displayName: string;
  color: string;
  content: string;
}

interface ConversationState {
  conversationId: string | null;
  status: 'idle' | 'running' | 'paused' | 'stopped' | 'budget_paused';
  totalCostUsd: number;
  budgetLimitUsd: number;
  alertThreshold: number;
  bubbles: Bubble[];
  error: string | null;
  load: (id: string) => Promise<void>;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  resume: (newBudgetLimitUsd?: number) => Promise<void>;
  stop: () => Promise<void>;
}

// Drives turns one at a time for as long as the conversation stays 'running'. This is a
// plain loop rather than self-recursion so there's exactly one error handler and no
// per-turn closure/promise-chain retained for the life of the run.
async function playTurn(get: () => ConversationState, set: (partial: Partial<ConversationState>) => void) {
  for (;;) {
    const state = get();
    if (state.status !== 'running' || !state.conversationId) return;

    try {
      const res = await fetch('/api/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: state.conversationId }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        set({ status: 'paused', error: body.error ?? `turn_failed_${res.status}` });
        return;
      }

      const participantId = res.headers.get('X-Participant-Id') ?? 'unknown';
      const displayName = decodeURIComponent(res.headers.get('X-Participant-Name') ?? 'IA');
      const color = decodeURIComponent(res.headers.get('X-Participant-Color') ?? '#888');
      const bubble: Bubble = { id: crypto.randomUUID(), participantId, displayName, color, content: '' };
      set({ bubbles: [...get().bubbles, bubble] });

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let raw = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        raw += decoder.decode(value, { stream: true });
        // Never show the trailing metadata payload in the bubble, even mid-stream.
        const { visible } = splitTurnStream(raw);
        bubble.content = visible;
        set({ bubbles: get().bubbles.map((b) => (b.id === bubble.id ? { ...bubble } : b)) });
      }

      const { visible, meta } = splitTurnStream(raw);
      bubble.content = visible;

      if (!meta || !meta.ok) {
        const message = (!meta ? bubble.content.trim() : meta.error) || 'Aucune reponse du modele';
        set({
          bubbles: get().bubbles.map((b) => (b.id === bubble.id ? { ...bubble } : b)),
          status: 'paused',
          error: message.slice(0, 200),
        });
        if (!bubble.content.trim()) {
          set({ bubbles: get().bubbles.filter((b) => b.id !== bubble.id) });
        }
        return;
      }

      set({
        bubbles: get().bubbles.map((b) => (b.id === bubble.id ? { ...bubble } : b)),
        totalCostUsd: meta.totalCostUsd,
        status: meta.status as ConversationState['status'],
      });
      // loop continues; the top-of-loop check re-reads status for the next turn
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      set({ status: 'paused', error: `Tour echoue : ${message}` });
      return;
    }
  }
}

export const useConversationStore = create<ConversationState>((set, get) => ({
  conversationId: null,
  status: 'idle',
  totalCostUsd: 0,
  budgetLimitUsd: 0,
  alertThreshold: 0.8,
  bubbles: [],
  error: null,

  load: async (id: string) => {
    const res = await fetch(`/api/conversations/${id}`);
    if (!res.ok) {
      set({ error: 'Conversation introuvable' });
      return;
    }
    const { conversation, messages } = await res.json();
    set({
      conversationId: conversation.id,
      status: conversation.status,
      totalCostUsd: conversation.totalCostUsd,
      budgetLimitUsd: conversation.budgetLimitUsd,
      alertThreshold: conversation.alertThreshold,
      bubbles: messages.map((m: any) => ({ id: m.id, participantId: m.participantId, displayName: m.displayName ?? 'IA', color: m.color ?? '#888', content: m.content })),
      error: null,
    });
    // The turn loop only exists as client-side recursion (playTurn); if the
    // conversation is genuinely 'running' server-side (e.g. a page refresh or a
    // second tab), resume driving it instead of leaving it looking stalled.
    if (conversation.status === 'running') {
      void playTurn(get, set);
    }
  },

  start: async () => {
    const { conversationId } = get();
    if (conversationId) {
      await fetch(`/api/conversations/${conversationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'running' }),
      });
    }
    set({ status: 'running', error: null });
    void playTurn(get, set);
  },

  pause: async () => {
    const { conversationId } = get();
    if (!conversationId) return;
    await fetch(`/api/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'paused' }),
    });
    set({ status: 'paused' });
  },

  resume: async (newBudgetLimitUsd?: number) => {
    const { conversationId } = get();
    if (!conversationId) return;
    await fetch(`/api/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'running', ...(newBudgetLimitUsd ? { budgetLimitUsd: newBudgetLimitUsd } : {}) }),
    });
    set({ status: 'running', ...(newBudgetLimitUsd ? { budgetLimitUsd: newBudgetLimitUsd } : {}) });
    void playTurn(get, set);
  },

  stop: async () => {
    const { conversationId } = get();
    set({ status: 'stopped' });
    if (!conversationId) return;
    await fetch(`/api/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'stopped' }),
    });
  },
}));
