export interface ModelInfo {
  id: string;
  name: string;
  description: string;
}

export class UnknownProviderError extends Error {
  constructor(provider: string) {
    super(`Unknown provider: ${provider}`);
  }
}

type CacheEntry = { models: ModelInfo[]; ts: number };
const cache = new Map<string, CacheEntry>();
const TTL = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;

function cached(key: string): ModelInfo[] | null {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.ts < TTL) return entry.models;
  return null;
}

function setCache(key: string, models: ModelInfo[]) {
  cache.set(key, { models, ts: Date.now() });
}

async function fetchOpenAI(): Promise<ModelInfo[]> {
  const cachedResult = cached('openai');
  if (cachedResult) return cachedResult;

  try {
    const res = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}`);
    const data = (await res.json()) as { data: { id: string }[] };
    const priority = ['gpt-5', 'o4', 'o3', 'gpt-4', 'o1'];
    const models = data.data
      .map((m) => ({ id: m.id, name: m.id, description: '' }))
      .filter((m) => !m.id.includes('inference') && !m.id.includes('tts') && !m.id.includes('dall-e') && !m.id.includes('whisper') && !m.id.includes('embedding') && !m.id.includes('babbage') && !m.id.includes('davinci') && !m.id.includes('omni-moderation'))
      .sort((a, b) => {
        const aIdx = priority.findIndex((p) => a.id.includes(p));
        const bIdx = priority.findIndex((p) => b.id.includes(p));
        if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
        if (aIdx !== -1) return -1;
        if (bIdx !== -1) return 1;
        return b.id.localeCompare(a.id);
      })
      .slice(0, 40);
    setCache('openai', models);
    return models;
  } catch (err) {
    console.error('OpenAI models fetch failed:', err);
    return FALLBACK_MODELS.openai;
  }
}

async function fetchAnthropic(): Promise<ModelInfo[]> {
  const cachedResult = cached('anthropic');
  if (cachedResult) return cachedResult;

  try {
    const key = process.env.ANTHROPIC_API_KEY;
    if (!key) throw new Error('No API key');
    const res = await fetch('https://api.anthropic.com/v1/models', {
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}`);
    const data = (await res.json()) as { data: { id: string; display_name: string }[] };
    const models = data.data
      .filter((m) => m.id.startsWith('claude'))
      .map((m) => ({
        id: m.id,
        name: m.display_name || m.id,
        description: '',
      }));
    if (models.length > 0) {
      setCache('anthropic', models);
      return models;
    }
    throw new Error('No models');
  } catch (err) {
    console.error('Anthropic models fetch failed:', err);
    return FALLBACK_MODELS.anthropic;
  }
}

async function fetchGoogle(): Promise<ModelInfo[]> {
  const cachedResult = cached('google');
  if (cachedResult) return cachedResult;

  try {
    const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!key) throw new Error('No API key');
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Google ${res.status}`);
    const data = (await res.json()) as { models: { name: string; displayName: string; description: string }[] };
    const models = data.models
      .filter((m) => m.name.startsWith('models/gemini') && !m.name.includes('vision') && !m.name.includes('embedding'))
      .map((m) => ({
        id: m.name.replace('models/', ''),
        name: m.displayName,
        description: m.description?.slice(0, 60) ?? '',
      }))
      .slice(0, 20);
    setCache('google', models);
    return models;
  } catch (err) {
    console.error('Google models fetch failed:', err);
    return FALLBACK_MODELS.google;
  }
}

const OPENROUTER_TOP_PREFIXES = [
  'anthropic/claude',
  'openai/gpt-5', 'openai/o4', 'openai/o3', 'openai/o1', 'openai/gpt-4',
  'google/gemini-2.5',
  'meta-llama/llama-4', 'meta-llama/llama-3.3', 'meta-llama/llama-3.1-405b',
  'deepseek/deepseek-r1', 'deepseek/deepseek-v3', 'deepseek/deepseek-chat',
  'mistralai/mistral-large', 'mistralai/mistral-small',
  'qwen/qwen-max', 'qwen/qwq', 'qwen/qwen-2.5-72b',
  'cohere/command-r-plus', 'cohere/command-r',
  'x-ai/grok-3', 'x-ai/grok-2',
  'amazon/nova-pro', 'amazon/nova-lite',
];

async function fetchOpenRouter(): Promise<ModelInfo[]> {
  const cachedResult = cached('openrouter');
  if (cachedResult) return cachedResult;

  try {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key) throw new Error('No API key');
    const res = await fetch('https://openrouter.ai/api/v1/models', {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
    const data = (await res.json()) as { data: { id: string; name: string; description?: string; context_length?: number }[] };

    const models = data.data
      .filter((m) => {
        return OPENROUTER_TOP_PREFIXES.some((prefix) => m.id.startsWith(prefix));
      })
      .sort((a, b) => (b.context_length ?? 0) - (a.context_length ?? 0))
      .map((m) => ({
        id: m.id,
        name: m.name || m.id,
        description: m.description?.slice(0, 80) ?? '',
      }))
      .slice(0, 30);

    if (models.length > 0) {
      setCache('openrouter', models);
      return models;
    }
    throw new Error('No models matched');
  } catch (err) {
    console.error('OpenRouter models fetch failed:', err);
    return FALLBACK_MODELS.openrouter;
  }
}

const FALLBACK_MODELS: Record<string, ModelInfo[]> = {
  anthropic: [
    { id: 'claude-sonnet-4-20250514', name: 'Claude Sonnet 4', description: 'Excellent rapport qualite/prix' },
    { id: 'claude-opus-4-20250514', name: 'Claude Opus 4', description: 'Plus puissant' },
    { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', description: 'Fiable' },
    { id: 'claude-3-5-haiku-20241022', name: 'Claude 3.5 Haiku', description: 'Rapide' },
  ],
  openai: [
    { id: 'gpt-4.1', name: 'GPT-4.1', description: 'Dernier modele flagship' },
    { id: 'gpt-4o', name: 'GPT-4o', description: 'Multimodal' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini', description: 'Economique' },
  ],
  google: [
    { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', description: 'Puissant' },
    { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', description: 'Rapide' },
  ],
  openrouter: [
    { id: 'anthropic/claude-sonnet-4-20250514', name: 'Claude Sonnet 4', description: 'Anthropic' },
    { id: 'openai/gpt-4.1', name: 'GPT-4.1', description: 'OpenAI' },
    { id: 'google/gemini-2.5-pro', name: 'Gemini 2.5 Pro', description: 'Google' },
    { id: 'meta-llama/llama-4-maverick', name: 'Llama 4 Maverick', description: 'Meta' },
    { id: 'deepseek/deepseek-r1', name: 'DeepSeek R1', description: 'Raisonnement' },
    { id: 'mistralai/mistral-large-2', name: 'Mistral Large 2', description: 'Mistral' },
  ],
};

const fetchers: Record<string, () => Promise<ModelInfo[]>> = {
  anthropic: fetchAnthropic,
  openai: fetchOpenAI,
  google: fetchGoogle,
  openrouter: fetchOpenRouter,
};

export async function getModels(provider: string): Promise<ModelInfo[]> {
  const fn = fetchers[provider];
  if (!fn) throw new UnknownProviderError(provider);
  return fn();
}
