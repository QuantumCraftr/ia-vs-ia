import { db } from '@/lib/db/client';
import { runTurn, ConversationNotRunningError, TurnInProgressError } from '@/lib/engine/run-turn';

export async function POST(req: Request) {
  let body: { conversationId?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'invalid_json' }, { status: 400 });
  }

  const { conversationId } = body;
  if (!conversationId) {
    return Response.json({ error: 'missing_conversation_id' }, { status: 400 });
  }

  let result;
  try {
    result = runTurn(db, conversationId);
  } catch (err) {
    console.error('runTurn sync error:', err);
    if (err instanceof ConversationNotRunningError) {
      return Response.json({ error: 'not_running' }, { status: 409 });
    }
    if (err instanceof TurnInProgressError) {
      return Response.json({ error: 'turn_in_progress' }, { status: 409 });
    }
    return Response.json({ error: 'turn_failed', message: (err as Error).message }, { status: 500 });
  }

  const encoder = new TextEncoder();
  const headers = {
    'Content-Type': 'text/plain; charset=utf-8',
    'X-Participant-Id': result.participant.id,
    'X-Participant-Name': encodeURIComponent(result.participant.displayName),
    'X-Participant-Color': encodeURIComponent(result.participant.color),
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of result.chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      } catch (err) {
        console.error('stream error:', err);
        try {
          controller.error(err);
        } catch {
          // controller already closed
        }
      }
    },
  });

  return new Response(stream, { headers });
}
