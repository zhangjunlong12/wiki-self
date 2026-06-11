import { AIProvider, getProvider, getCustomEndpoint } from './ai';

// OpenAI embedding model — cheapest option with good quality (1536-dim)
const EMBEDDING_MODEL = 'text-embedding-3-small';

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

async function getEmbeddingEndpoint(provider: AIProvider): Promise<{ url: string; model: string } | null> {
  if (provider === 'openai') {
    return { url: 'https://api.openai.com/v1/embeddings', model: EMBEDDING_MODEL };
  }
  if (provider === 'custom') {
    const endpoint = await getCustomEndpoint();
    // Derive embedding URL from chat completions endpoint
    const url = endpoint.replace(/\/chat\/completions\/?$/, '/embeddings');
    if (url === endpoint) {
      // Fallback if the endpoint doesn't follow the /chat/completions pattern
      return null;
    }
    return { url, model: EMBEDDING_MODEL };
  }
  return null;
}

export async function supportsEmbeddings(provider: AIProvider): Promise<boolean> {
  const ep = await getEmbeddingEndpoint(provider);
  return ep !== null;
}

export async function getEmbedding(
  text: string,
  apiKey: string,
  provider: AIProvider,
): Promise<number[] | null> {
  try {
    const ep = await getEmbeddingEndpoint(provider);
    if (!ep) return null;

    // Truncate to avoid exceeding embedding model limits (8K tokens for text-embedding-3-small)
    const input = text.length > 20000 ? text.slice(0, 20000) : text;

    const res = await fetch(ep.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: ep.model, input }),
    });

    if (!res.ok) return null;

    const data = await res.json();
    return data.data?.[0]?.embedding || null;
  } catch {
    return null;
  }
}
