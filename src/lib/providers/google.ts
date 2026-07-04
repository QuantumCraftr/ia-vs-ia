import { google } from '@ai-sdk/google';
import { createStreamingModel } from './base';
import type { ChatModel } from './types';

export function createGoogleModel(modelId: string): ChatModel {
  return createStreamingModel(google(modelId));
}
