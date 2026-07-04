// Marker appended after the visible reply text in the /api/turn stream, followed by a
// JSON-encoded TurnMeta payload. Using a printable-but-effectively-never-produced-by-an-LLM
// token avoids control-character encoding pitfalls while still being safe to search for.
export const TURN_META_MARKER = '⁣⁣TURN_META⁣⁣';

export interface TurnMetaSuccess {
  ok: true;
  totalCostUsd: number;
  status: string;
}

export interface TurnMetaFailure {
  ok: false;
  error: string;
}

export type TurnMeta = TurnMetaSuccess | TurnMetaFailure;

export function encodeTurnMeta(meta: TurnMeta): string {
  return `${TURN_META_MARKER}${JSON.stringify(meta)}`;
}

export function splitTurnStream(raw: string): { visible: string; meta: TurnMeta | null } {
  const idx = raw.indexOf(TURN_META_MARKER);
  if (idx === -1) return { visible: raw, meta: null };
  const visible = raw.slice(0, idx);
  try {
    const meta = JSON.parse(raw.slice(idx + TURN_META_MARKER.length)) as TurnMeta;
    return { visible, meta };
  } catch {
    return { visible, meta: null };
  }
}
