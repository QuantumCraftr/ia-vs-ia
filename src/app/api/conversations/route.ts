import { db } from '@/lib/db/client';
import { createConversation, addParticipants, listConversations } from '@/lib/db/queries';

export async function GET() {
  return Response.json(listConversations(db));
}

export async function POST(req: Request) {
  const body = await req.json();
  const hasValidBudget = typeof body.budgetLimitUsd === 'number' && body.budgetLimitUsd > 0;
  if (!body.title || !body.mode || !hasValidBudget || !Array.isArray(body.participants) || body.participants.length < 2) {
    return Response.json({ error: 'invalid_body' }, { status: 400 });
  }

  const alertThreshold =
    typeof body.alertThreshold === 'number' ? Math.min(Math.max(body.alertThreshold, 0), 0.99) : undefined;

  const conversation = createConversation(db, {
    title: body.title,
    mode: body.mode,
    topic: body.topic ?? null,
    budgetLimitUsd: body.budgetLimitUsd,
    alertThreshold,
  });

  const participants = addParticipants(
    db,
    conversation.id,
    body.participants.map((p: any, i: number) => ({
      position: i,
      provider: p.provider,
      model: p.model,
      systemPrompt: p.systemPrompt ?? null,
      displayName: p.displayName,
      color: p.color,
    }))
  );

  return Response.json({ conversation, participants }, { status: 201 });
}
