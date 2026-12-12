import { env, stripTrailingSlash } from "../config/env.js";

const base = stripTrailingSlash(env.OLLAMA_HOST);

export type ToolCall = { name: string; args: Record<string, unknown> };

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_name?: string;
  tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
};

export type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

export type ChatResponse = { content: string; toolCalls: ToolCall[] };

export type ChatFn = (messages: ChatMessage[], options?: { temperature?: number }) => Promise<string>;
export type ChatWithToolsFn = (
  messages: ChatMessage[],
  tools: ToolDef[],
  options?: { temperature?: number; signal?: AbortSignal },
) => Promise<ChatResponse>;

async function readJson(path: string, init: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, { ...init, signal: init.signal ?? AbortSignal.timeout(300_000) });
  } catch (cause) {
    throw new Error(`Cannot reach Ollama at ${base} (${path}). Is it running? Cause: ${String(cause)}`, { cause });
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Ollama ${init.method ?? "GET"} ${path} -> ${response.status}: ${body}`);
  }
  return response.json();
}

/** Plain chat (router, chat specialist). */
export const chat: ChatFn = async (messages, options) => {
  const data = (await readJson("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: env.CHAT_MODEL,
      messages,
      stream: false,
      options: { temperature: options?.temperature ?? 0.2 },
    }),
  })) as { message?: { content?: string } };
  return data.message?.content ?? "";
};

function normalizeArgs(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  if (typeof raw === "string" && raw.trim().length > 0) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

/**
 * D56: native tool calling. llama3.2 on Ollama returns structured
 * message.tool_calls — the model picks tools and fills arguments itself;
 * Zod validation still happens in the registry before anything executes.
 */
export const chatWithTools: ChatWithToolsFn = async (messages, tools, options) => {
  const data = (await readJson("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    signal: options?.signal,
    body: JSON.stringify({
      model: env.CHAT_MODEL,
      messages,
      tools,
      stream: false,
      options: { temperature: options?.temperature ?? 0.2 },
    }),
  })) as {
    message?: {
      content?: string;
      tool_calls?: { function?: { name?: string; arguments?: unknown } }[];
    };
  };
  const calls = data.message?.tool_calls ?? [];
  return {
    content: data.message?.content ?? "",
    toolCalls: calls
      .filter((c) => c.function?.name)
      .map((c) => ({ name: c.function!.name!, args: normalizeArgs(c.function!.arguments) })),
  };
};

/** Batch embeddings. Callers add the search_query prefix for questions. */
export async function embedBatch(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const data = (await readJson("/api/embed", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: env.EMBED_MODEL, input: texts }),
  })) as { embeddings?: number[][] };
  if (!data.embeddings || data.embeddings.length !== texts.length) {
    throw new Error(`Ollama /api/embed returned ${data.embeddings?.length ?? 0} vectors for ${texts.length} texts`);
  }
  return data.embeddings;
}

export const QUERY_PREFIX = "search_query: ";

export async function embedQuery(text: string): Promise<number[]> {
  const [vector] = await embedBatch([QUERY_PREFIX + text]);
  return vector!;
}
