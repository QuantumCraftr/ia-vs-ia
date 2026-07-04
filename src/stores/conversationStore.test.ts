import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useConversationStore } from './conversationStore';

function textResponse(body: string, headers: Record<string, string> = {}) {
  return new Response(body, { headers });
}

function jsonResponse(data: unknown) {
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
}

import { encodeTurnMeta } from '@/lib/engine/turn-protocol';

describe('conversationStore', () => {
  beforeEach(() => {
    useConversationStore.setState(useConversationStore.getInitialState());
  });

  it('loads a conversation snapshot without auto-resuming', async () => {
    const conversation = { id: 'c1', status: 'idle', totalCostUsd: 0, budgetLimitUsd: 5, alertThreshold: 0.8 };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ conversation, participants: [], messages: [] }))
    );

    await useConversationStore.getState().load('c1');

    const state = useConversationStore.getState();
    expect(state.conversationId).toBe('c1');
    expect(state.status).toBe('idle');
    expect(state.budgetLimitUsd).toBe(5);
  });

  it('runs turns in a loop until stopped', async () => {
    const conversation = { id: 'c1', status: 'running', totalCostUsd: 0, budgetLimitUsd: 5, alertThreshold: 0.8 };
    let turnCount = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/turn') {
          turnCount += 1;

          const meta = encodeTurnMeta({ ok: true, totalCostUsd: 0.001 * turnCount, status: turnCount >= 2 ? 'stopped' : 'running' });
          const body = `hello from turn ${turnCount}${meta}`;

          return Promise.resolve(textResponse(body, {
            'X-Participant-Id': 'p1',
            'X-Participant-Name': 'Test IA',
            'X-Participant-Color': encodeURIComponent('#ff0'),
          }));
        }
        return Promise.resolve(jsonResponse({ conversation, participants: [], messages: [] }));
      })
    );

    await useConversationStore.getState().load('c1');
    useConversationStore.getState().start();

    await vi.waitFor(() => expect(turnCount).toBeGreaterThanOrEqual(2));
    expect(useConversationStore.getState().status).toBe('stopped');
  });
});
