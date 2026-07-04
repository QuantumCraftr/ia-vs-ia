import { openai } from '@ai-sdk/openai';
import { createStreamingModel } from './base';
import type { ChatModel } from './types';

export function createOpenAIModel(modelId: string): ChatModel {
  return createStreamingModel(openai(modelId));
}
