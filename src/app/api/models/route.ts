import { getModels, UnknownProviderError, type ModelInfo } from '@/lib/models';

const PROVIDERS = ['anthropic', 'openai', 'google', 'openrouter'] as const;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const provider = searchParams.get('provider');

  if (provider) {
    try {
      const models = await getModels(provider);
      return Response.json(models);
    } catch (err) {
      if (err instanceof UnknownProviderError) {
        return Response.json({ error: 'unknown_provider' }, { status: 400 });
      }
      throw err;
    }
  }

  const results = await Promise.all(PROVIDERS.map((p) => getModels(p)));
  const all: Record<string, ModelInfo[]> = {};
  PROVIDERS.forEach((p, i) => {
    all[p] = results[i];
  });
  return Response.json(all);
}
