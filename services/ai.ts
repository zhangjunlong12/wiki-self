import * as SecureStore from 'expo-secure-store';
import * as db from './database';
import { ChatMessage, ContextMode } from '../types';
import { cosineSimilarity, getEmbedding, supportsEmbeddings } from './embeddings';

const API_KEY_KEY = 'ai_api_key';
const PROVIDER_KEY = 'ai_provider';
const CUSTOM_ENDPOINT_KEY = 'ai_custom_endpoint';
const CUSTOM_MODEL_KEY = 'ai_custom_model';
const CONTEXT_MODE_KEY = 'ai_context_mode';
const MAX_NOTES = 200;
const TOP_K = 5;
const MAX_NOTE_CHARS = 1000;

export type AIProvider = 'anthropic' | 'openai' | 'custom';
export type { ContextMode };

// ── Key management ──

export async function getApiKey(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(API_KEY_KEY);
  } catch {
    return null;
  }
}

export async function setApiKey(key: string): Promise<void> {
  await SecureStore.setItemAsync(API_KEY_KEY, key);
}

export async function deleteApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(API_KEY_KEY);
}

export async function getProvider(): Promise<AIProvider> {
  try {
    const p = await SecureStore.getItemAsync(PROVIDER_KEY);
    return (p as AIProvider) || 'anthropic';
  } catch {
    return 'anthropic';
  }
}

export async function setProvider(provider: AIProvider): Promise<void> {
  await SecureStore.setItemAsync(PROVIDER_KEY, provider);
}

export async function getCustomEndpoint(): Promise<string> {
  try {
    return await SecureStore.getItemAsync(CUSTOM_ENDPOINT_KEY) || 'https://api.deepseek.com/v1/chat/completions';
  } catch {
    return 'https://api.deepseek.com/v1/chat/completions';
  }
}

export async function setCustomEndpoint(url: string): Promise<void> {
  await SecureStore.setItemAsync(CUSTOM_ENDPOINT_KEY, url);
}

export async function getCustomModel(): Promise<string> {
  try {
    return await SecureStore.getItemAsync(CUSTOM_MODEL_KEY) || 'deepseek-chat';
  } catch {
    return 'deepseek-chat';
  }
}

export async function setCustomModel(model: string): Promise<void> {
  await SecureStore.setItemAsync(CUSTOM_MODEL_KEY, model);
}

export async function getContextMode(): Promise<ContextMode> {
  try {
    const m = await SecureStore.getItemAsync(CONTEXT_MODE_KEY);
    return (m as ContextMode) || 'keyword';
  } catch {
    return 'keyword';
  }
}

export async function setContextMode(mode: ContextMode): Promise<void> {
  await SecureStore.setItemAsync(CONTEXT_MODE_KEY, mode);
}

// ── Note context ──

function scoreRelevance(query: string, content: string): number {
  const queryTerms = query.toLowerCase().split(/\s+/).filter(t => t.length > 0);
  if (queryTerms.length === 0) return 0;
  const contentLower = content.toLowerCase();
  let score = 0;
  for (const term of queryTerms) {
    let idx = -1;
    while ((idx = contentLower.indexOf(term, idx + 1)) !== -1) {
      score += 1;
    }
  }
  return score / Math.max(1, contentLower.length / 100);
}

function truncateNotes(contents: string[]): string[] {
  return contents.map(s => {
    if (s.length > MAX_NOTE_CHARS) {
      return s.slice(0, MAX_NOTE_CHARS) + '...';
    }
    return s;
  });
}

async function getRelevantNotesByKeyword(query: string): Promise<string[]> {
  const allNotes = await db.getAllNotes();
  const recent = allNotes.slice(0, MAX_NOTES);

  if (recent.length === 0) return [];

  const scored = recent.map(n => ({
    content: n.content.trim(),
    score: scoreRelevance(query, n.content),
  }));

  scored.sort((a, b) => b.score - a.score);

  const topK = scored.slice(0, TOP_K).filter(s => s.score > 0);
  if (topK.length === 0 && scored.length > 0) {
    return scored.slice(0, TOP_K).map(s => s.content);
  }

  return truncateNotes(topK.map(s => s.content));
}

async function getRelevantNotesBySemantic(query: string): Promise<string[]> {
  const apiKey = await getApiKey();
  if (!apiKey) return getRelevantNotesByKeyword(query);

  const provider = await getProvider();
  const supported = await supportsEmbeddings(provider);
  if (!supported) return getRelevantNotesByKeyword(query);

  try {
    const queryEmbedding = await getEmbedding(query, apiKey, provider);
    if (!queryEmbedding) return getRelevantNotesByKeyword(query);

    const allNotes = await db.getAllNotes();
    const notesWithEmbeddings = allNotes
      .slice(0, MAX_NOTES)
      .filter(n => n.embedding && n.embedding.length > 0);

    if (notesWithEmbeddings.length === 0) {
      return getRelevantNotesByKeyword(query);
    }

    const scored = notesWithEmbeddings.map(n => ({
      content: n.content.trim(),
      score: cosineSimilarity(queryEmbedding, n.embedding!),
    }));

    scored.sort((a, b) => b.score - a.score);
    return truncateNotes(scored.slice(0, TOP_K).map(s => s.content));
  } catch {
    return getRelevantNotesByKeyword(query);
  }
}

async function getRelevantNotes(query: string): Promise<string[]> {
  const mode = await getContextMode();

  if (mode === 'none') return [];
  if (mode === 'semantic') return getRelevantNotesBySemantic(query);
  return getRelevantNotesByKeyword(query);
}

// ── System prompt ──

function buildSystemPrompt(noteContexts: string[]): string {
  if (noteContexts.length === 0) {
    return `You are an AI assistant for "灵感速记" (InspirationPad), a note-taking app. The user has no notes yet, or no notes match their query. Answer their questions helpfully based on your general knowledge. Keep responses concise. Reply in the same language as the user (Chinese or English).`;
  }

  const notesBlock = noteContexts
    .map((c, i) => `[Note ${i + 1}]\n${c}`)
    .join('\n\n---\n\n');

  return `You are an AI assistant for "灵感速记" (InspirationPad), a note-taking app. You have access to the user's personal notes. Answer questions based on the note content below when relevant. If the notes don't contain the answer, use your general knowledge and let the user know.

Here are the user's most relevant notes:
---
${notesBlock}
---

When answering:
- Reference specific notes when applicable (e.g., "根据你的笔记...")
- Keep responses concise and helpful
- Reply in the same language as the user (Chinese or English)`;
}

// ── Embedding generation ──

export async function generateAndStoreNoteEmbedding(noteId: string, content: string): Promise<void> {
  try {
    const mode = await getContextMode();
    if (mode !== 'semantic') return;

    const apiKey = await getApiKey();
    if (!apiKey) return;

    const provider = await getProvider();
    const embedding = await getEmbedding(content, apiKey, provider);
    if (!embedding) return;

    await db.updateNoteEmbedding(noteId, embedding);
  } catch {
    // Fire-and-forget — never throw
  }
}

export async function batchGenerateEmbeddings(
  onProgress?: (done: number, total: number) => void,
): Promise<void> {
  try {
    const apiKey = await getApiKey();
    if (!apiKey) return;

    const provider = await getProvider();
    const allNotes = await db.getAllNotes();
    const needsEmbedding = allNotes.filter(
      n => n.content.trim() && (!n.embedding || n.embedding.length === 0),
    );

    if (needsEmbedding.length === 0) return;

    for (let i = 0; i < needsEmbedding.length; i++) {
      const note = needsEmbedding[i];
      const embedding = await getEmbedding(note.content.trim(), apiKey, provider);
      if (embedding) {
        await db.updateNoteEmbedding(note.id, embedding);
      }
      onProgress?.(i + 1, needsEmbedding.length);
    }
  } catch {
    // Best effort
  }
}

// ── LLM API calls ──

function buildMessages(
  systemPrompt: string,
  history: ChatMessage[],
  newUserMessage: string,
): { role: string; content: string }[] {
  const msgs: { role: string; content: string }[] = [
    { role: 'system', content: systemPrompt },
  ];

  // Include last N exchanges from history (skip system messages)
  const recentHistory = history.filter(m => m.role !== 'system').slice(-10);
  for (const m of recentHistory) {
    msgs.push({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content });
  }
  msgs.push({ role: 'user', content: newUserMessage });

  return msgs;
}

// Non-streaming send
export async function sendMessage(
  messages: ChatMessage[],
  newUserMessage: string,
  apiKey: string,
  provider: AIProvider,
): Promise<string> {
  const noteContexts = await getRelevantNotes(newUserMessage);
  const systemPrompt = buildSystemPrompt(noteContexts);
  const apiMessages = buildMessages(systemPrompt, messages, newUserMessage);

  if (provider === 'anthropic') {
    return sendAnthropic(apiMessages, apiKey);
  }
  if (provider === 'custom') {
    const endpoint = await getCustomEndpoint();
    const model = await getCustomModel();
    return sendOpenAICompat(apiMessages, apiKey, endpoint, model);
  }
  return sendOpenAI(apiMessages, apiKey);
}

async function sendAnthropic(
  msgs: { role: string; content: string }[],
  apiKey: string,
): Promise<string> {
  const systemMsg = msgs.find(m => m.role === 'system');
  const conversation = msgs.filter(m => m.role !== 'system');

  const body: any = {
    model: 'claude-sonnet-4-5',
    max_tokens: 2048,
    messages: conversation,
  };
  if (systemMsg) {
    body.system = systemMsg.content;
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Anthropic API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data.content?.[0]?.text || '';
}

async function sendOpenAI(
  msgs: { role: string; content: string }[],
  apiKey: string,
): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      max_tokens: 2048,
      messages: msgs.map(m => {
        if (m.role === 'system') return { role: 'system', content: m.content };
        return { role: 'user', content: m.content };
      }),
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`OpenAI API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

async function sendOpenAICompat(
  msgs: { role: string; content: string }[],
  apiKey: string,
  endpoint: string,
  model: string,
): Promise<string> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      max_tokens: 2048,
      messages: msgs,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data.choices?.[0]?.message?.content || '';
}

// ── Streaming ──

// XHR-based SSE streaming — works in React Native Hermes where
// response.body.getReader() (Web Streams API) is not available.
function sseFetch(
  url: string,
  method: string,
  headers: Record<string, string>,
  body: string,
  onLine: (data: string) => void,
  abortSignal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url);

    for (const [key, value] of Object.entries(headers)) {
      xhr.setRequestHeader(key, value);
    }

    let lastProcessed = 0;
    let buffer = '';

    xhr.onreadystatechange = () => {
      if (xhr.readyState === XMLHttpRequest.LOADING || xhr.readyState === XMLHttpRequest.DONE) {
        const newText = xhr.responseText.substring(lastProcessed);
        lastProcessed = xhr.responseText.length;

        buffer += newText;
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('data: ')) {
            onLine(trimmed.slice(6));
          }
        }
      }

      if (xhr.readyState === XMLHttpRequest.DONE) {
        // Process any remaining data in buffer
        const trimmed = buffer.trim();
        if (trimmed.startsWith('data: ')) {
          onLine(trimmed.slice(6));
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`HTTP ${xhr.status}: ${xhr.responseText?.slice(0, 500)}`));
        }
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error'));
    };

    xhr.ontimeout = () => {
      reject(new Error('Request timed out'));
    };

    if (abortSignal) {
      abortSignal.addEventListener('abort', () => xhr.abort());
    }

    xhr.send(body);
  });
}

export async function sendMessageStream(
  messages: ChatMessage[],
  newUserMessage: string,
  apiKey: string,
  provider: AIProvider,
  onChunk: (text: string) => void,
  onDone: () => void,
  onError: (error: Error) => void,
  abortSignal?: AbortSignal,
): Promise<void> {
  try {
    const noteContexts = await getRelevantNotes(newUserMessage);
    const systemPrompt = buildSystemPrompt(noteContexts);
    const apiMessages = buildMessages(systemPrompt, messages, newUserMessage);

    if (provider === 'anthropic') {
      await streamAnthropic(apiMessages, apiKey, onChunk, onDone, abortSignal);
    } else if (provider === 'custom') {
      const endpoint = await getCustomEndpoint();
      const model = await getCustomModel();
      await streamOpenAICompat(apiMessages, apiKey, endpoint, model, onChunk, onDone, abortSignal);
    } else {
      await streamOpenAI(apiMessages, apiKey, onChunk, onDone, abortSignal);
    }
  } catch (err: any) {
    if (err.name === 'AbortError') {
      onDone();
      return;
    }
    onError(err instanceof Error ? err : new Error(String(err)));
  }
}

async function streamAnthropic(
  msgs: { role: string; content: string }[],
  apiKey: string,
  onChunk: (text: string) => void,
  onDone: () => void,
  abortSignal?: AbortSignal,
): Promise<void> {
  const systemMsg = msgs.find(m => m.role === 'system');
  const conversation = msgs.filter(m => m.role !== 'system');

  const body: any = {
    model: 'claude-sonnet-4-5',
    max_tokens: 2048,
    messages: conversation,
    stream: true,
  };
  if (systemMsg) body.system = systemMsg.content;

  await sseFetch(
    'https://api.anthropic.com/v1/messages',
    'POST',
    {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    JSON.stringify(body),
    (data) => {
      if (data === '[DONE]') return;
      try {
        const json = JSON.parse(data);
        const text =
          json.type === 'content_block_delta'
            ? json.delta?.text
            : json.type === 'content_block_start'
              ? json.content_block?.text
              : '';
        if (text) onChunk(text);
      } catch {
        // Skip unparseable events
      }
    },
    abortSignal,
  );

  onDone();
}

async function streamOpenAI(
  msgs: { role: string; content: string }[],
  apiKey: string,
  onChunk: (text: string) => void,
  onDone: () => void,
  abortSignal?: AbortSignal,
): Promise<void> {
  await sseFetch(
    'https://api.openai.com/v1/chat/completions',
    'POST',
    {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    JSON.stringify({
      model: 'gpt-4o-mini',
      max_tokens: 2048,
      messages: msgs,
      stream: true,
    }),
    (data) => {
      if (data === '[DONE]') return;
      try {
        const json = JSON.parse(data);
        const text = json.choices?.[0]?.delta?.content;
        if (text) onChunk(text);
      } catch {
        // Skip unparseable events
      }
    },
    abortSignal,
  );

  onDone();
}

async function streamOpenAICompat(
  msgs: { role: string; content: string }[],
  apiKey: string,
  endpoint: string,
  model: string,
  onChunk: (text: string) => void,
  onDone: () => void,
  abortSignal?: AbortSignal,
): Promise<void> {
  await sseFetch(
    endpoint,
    'POST',
    {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    JSON.stringify({
      model,
      max_tokens: 2048,
      messages: msgs,
      stream: true,
    }),
    (data) => {
      if (data === '[DONE]') return;
      try {
        const json = JSON.parse(data);
        const text = json.choices?.[0]?.delta?.content;
        if (text) onChunk(text);
      } catch {
        // Skip unparseable events
      }
    },
    abortSignal,
  );

  onDone();
}