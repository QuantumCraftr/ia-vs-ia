import { streamText } from 'ai';
import type { ChatModel } from './types';

type StreamTextModel = Parameters<typeof streamText>[0]['model'];

export function createStreamingModel(model: StreamTextModel): ChatModel {
  return {
    streamResponse({ systemPrompt, messages }) {
      const result = streamText({ model, system: systemPrompt, messages });
      const usage = result.usage.then((u) => ({
        inputTokens: u.inputTokens ?? 0,
        outputTokens: u.outputTokens ?? 0,
      }));
      return { textStream: result.textStream, usage };
    },
  };
}
