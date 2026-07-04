export interface Rate {
  inputPerMillion: number;
  outputPerMillion: number;
}

export const PRICING: Record<string, Rate> = {
  'anthropic:claude-opus-4-20250514': { inputPerMillion: 15, outputPerMillion: 75 },
  'anthropic:claude-sonnet-4-20250514': { inputPerMillion: 3, outputPerMillion: 15 },
  'anthropic:claude-3-5-haiku-20241022': { inputPerMillion: 0.8, outputPerMillion: 4 },
  'openai:gpt-5': { inputPerMillion: 5, outputPerMillion: 15 },
  'openai:gpt-5-mini': { inputPerMillion: 0.5, outputPerMillion: 2 },
  'openai:gpt-4.1': { inputPerMillion: 2, outputPerMillion: 8 },
  'openai:gpt-4o': { inputPerMillion: 2.5, outputPerMillion: 10 },
  'openai:gpt-4o-mini': { inputPerMillion: 0.15, outputPerMillion: 0.6 },
  'google:gemini-2.5-pro': { inputPerMillion: 1.25, outputPerMillion: 5 },
  'google:gemini-2.5-flash': { inputPerMillion: 0.15, outputPerMillion: 0.6 },
};

const FALLBACK_RATE: Rate = { inputPerMillion: 1, outputPerMillion: 3 };

export function calculateCost(provider: string, model: string, inputTokens: number, outputTokens: number): number {
  const rate = PRICING[`${provider}:${model}`] ?? FALLBACK_RATE;
  return (inputTokens / 1_000_000) * rate.inputPerMillion + (outputTokens / 1_000_000) * rate.outputPerMillion;
}
