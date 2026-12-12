import { env, stripTrailingSlash } from "../config/env.js";

const base = stripTrailingSlash(env.OLLAMA_HOST);

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ChatOptions = {
  temperature?: number;
  numCtx?: number;
  numPredict?: number;
};

export type CompleteFn = (messages: ChatMessage[], options?: ChatOptions) => Promise<string>;

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      signal: AbortSignal.timeout(300_000),
    });
  } catch (cause) {
    throw new Error(`Cannot reach Ollama at ${base} (${path}). Is it running? Cause: ${String(cause)}`, { cause });
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Ollama ${init?.method ?? "GET"} ${path} -> ${response.status}: ${body}`);
  }
  return response.json();
}

function nativeOptions(options?: ChatOptions): Record<string, number> {
  const out: Record<string, number> = {
    temperature: options?.temperature ?? env.LLM_TEMPERATURE,
  };
  if (options?.numCtx !== undefined) out.num_ctx = options.numCtx;
  if (options?.numPredict !== undefined) out.num_predict = options.numPredict;
  return out;
}

/** Non-streaming chat via native /api/chat. */
export const chat: CompleteFn = async (messages, options) => {
  const data = (await requestJson("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: env.CHAT_MODEL, messages, stream: false, options: nativeOptions(options) }),
  })) as { message?: { content?: string } };
  return data.message?.content ?? "";
};

/** Streaming chat: yields content deltas as Ollama emits them (NDJSON). */
export async function* chatStream(
  messages: ChatMessage[],
  options?: ChatOptions,
): AsyncGenerator<string> {
  let response: Response;
  try {
    response = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: env.CHAT_MODEL, messages, stream: true, options: nativeOptions(options) }),
      signal: AbortSignal.timeout(300_000),
    });
  } catch (cause) {
    throw new Error(`Cannot reach Ollama at ${base} (/api/chat). Is it running? Cause: ${String(cause)}`, { cause });
  }
  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => "");
    throw new Error(`Ollama POST /api/chat -> ${response.status}: ${text}`);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl = buffer.indexOf("\n");
    while (nl >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) {
        const parsed = JSON.parse(line) as { message?: { content?: string } };
        if (parsed.message?.content) yield parsed.message.content;
      }
      nl = buffer.indexOf("\n");
    }
  }
}

/** Batch embeddings via native /api/embed. Callers add task prefixes (D4). */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const data = (await requestJson("/api/embed", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: env.EMBED_MODEL, input: texts }),
  })) as { embeddings?: number[][] };
  if (!data.embeddings || data.embeddings.length !== texts.length) {
    throw new Error(
      `Ollama /api/embed returned ${data.embeddings?.length ?? 0} vectors for ${texts.length} texts`,
    );
  }
  return data.embeddings;
}
