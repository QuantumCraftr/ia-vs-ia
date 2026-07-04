import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { createStreamingModel } from './base';
import type { ChatModel } from './types';

const openrouter = createOpenRouter({ apiKey: process.env.OPENROUTER_API_KEY });

export function createOpenRouterModel(modelId: string): ChatModel {
  return createStreamingModel(openrouter(modelId));
}
