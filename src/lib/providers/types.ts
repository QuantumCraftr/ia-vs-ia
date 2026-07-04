export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

export interface StreamResponseParams {
  systemPrompt: string;
  messages: ChatMessageInput[];
}

export interface StreamResponseResult {
  textStream: AsyncIterable<string>;
  usage: PromiseLike<{ inputTokens: number; outputTokens: number }>;
}

export type ProviderId = 'anthropic' | 'openai' | 'google' | 'openrouter';

export interface ChatModel {
  streamResponse(params: StreamResponseParams): StreamResponseResult;
}
