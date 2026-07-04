import { db } from '@/lib/db/client';
import { getConversation, getParticipants, getMessages, updateConversationStatus, updateBudgetLimit } from '@/lib/db/queries';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversation = getConversation(db, id);
  if (!conversation) return Response.json({ error: 'not_found' }, { status: 404 });

  const participants = getParticipants(db, id);
  const participantMap = new Map(participants.map((p) => [p.id, p]));

  const rawMessages = getMessages(db, id);
  const messages = rawMessages.map((m) => {
    const p = participantMap.get(m.participantId);
    return {
      ...m,
      displayName: p?.displayName ?? 'IA',
      color: p?.color ?? '#888',
    };
  });

  return Response.json({ conversation, participants, messages });
}

const VALID_STATUSES = ['running', 'paused', 'stopped', 'budget_paused'];

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversation = getConversation(db, id);
  if (!conversation) return Response.json({ error: 'not_found' }, { status: 404 });

  const body = await req.json();

  if (body.status !== undefined) {
    if (!VALID_STATUSES.includes(body.status)) {
      return Response.json({ error: 'invalid_status' }, { status: 400 });
    }
    updateConversationStatus(db, id, body.status);
  }

  if (body.budgetLimitUsd !== undefined) {
    if (typeof body.budgetLimitUsd !== 'number' || !(body.budgetLimitUsd > 0)) {
      return Response.json({ error: 'invalid_budget' }, { status: 400 });
    }
    updateBudgetLimit(db, id, body.budgetLimitUsd);
  }

  return Response.json({ conversation: getConversation(db, id) });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const conversation = getConversation(db, id);
  if (!conversation) return Response.json({ error: 'not_found' }, { status: 404 });

  db.prepare('DELETE FROM messages WHERE conversation_id = ?').run(id);
  db.prepare('DELETE FROM participants WHERE conversation_id = ?').run(id);
  db.prepare('DELETE FROM conversations WHERE id = ?').run(id);

  return Response.json({ deleted: id });
}
