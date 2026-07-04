import { anthropic } from '@ai-sdk/anthropic';
import { createStreamingModel } from './base';
import type { ChatModel } from './types';

export function createAnthropicModel(modelId: string): ChatModel {
  return createStreamingModel(anthropic(modelId));
}
