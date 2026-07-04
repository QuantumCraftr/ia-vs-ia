import type { ChatModel, ProviderId } from './types';
import { createAnthropicModel } from './anthropic';
import { createOpenAIModel } from './openai';
import { createGoogleModel } from './google';
import { createOpenRouterModel } from './openrouter';

export type { ProviderId };

export function getChatModel(provider: ProviderId, modelId: string): ChatModel {
  switch (provider) {
    case 'anthropic':
      return createAnthropicModel(modelId);
    case 'openai':
      return createOpenAIModel(modelId);
    case 'google':
      return createGoogleModel(modelId);
    case 'openrouter':
      return createOpenRouterModel(modelId);
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

export type { ChatModel } from './types';
