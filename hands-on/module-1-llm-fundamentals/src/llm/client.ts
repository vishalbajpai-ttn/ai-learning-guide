import { env, stripTrailingSlash } from "../config/env.js";

const base = stripTrailingSlash(env.OLLAMA_HOST);

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type NativeOptions = {
  temperature?: number;
  topP?: number;
  topK?: number;
  numCtx?: number;
  numPredict?: number;
};

const REQUEST_TIMEOUT_MS = 300_000;

async function postJson(path: string, body: unknown): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (cause) {
    throw new Error(
      `Cannot reach Ollama at ${base} (${path}). Is it running? Cause: ${String(cause)}`,
      { cause },
    );
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Ollama POST ${path} -> ${response.status}: ${text}`);
  }
  return response;
}

function nativeOptions(options?: NativeOptions): Record<string, number> {
  const out: Record<string, number> = {};
  out.temperature = options?.temperature ?? env.LLM_TEMPERATURE;
  if (options?.topP !== undefined) out.top_p = options.topP;
  if (options?.topK !== undefined) out.top_k = options.topK;
  if (options?.numCtx !== undefined) out.num_ctx = options.numCtx;
  if (options?.numPredict !== undefined) out.num_predict = options.numPredict;
  return out;
}

/** D08: first TS completion via the OpenAI-compatible /v1 endpoint (non-streaming). */
export async function completeViaOpenAiCompat(
  messages: ChatMessage[],
  temperature = env.LLM_TEMPERATURE,
): Promise<string> {
  const response = await postJson("/v1/chat/completions", {
    model: env.CHAT_MODEL,
    messages,
    temperature,
  });
  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content ?? "";
}

/** Native /api/chat with sampling + context options (D09/D11/D12/D14). */
export async function nativeChat(
  messages: ChatMessage[],
  options?: NativeOptions & { format?: unknown },
): Promise<string> {
  const { format, ...native } = options ?? {};
  const response = await postJson("/api/chat", {
    model: env.CHAT_MODEL,
    messages,
    stream: false,
    options: nativeOptions(native),
    ...(format !== undefined ? { format } : {}),
  });
  const data = (await response.json()) as { message?: { content?: string } };
  return data.message?.content ?? "";
}

/** D07: native streaming — Ollama sends JSON lines, one token-chunk per line. */
export async function* nativeChatStream(
  messages: ChatMessage[],
  options?: NativeOptions,
): AsyncGenerator<string> {
  const response = await postJson("/api/chat", {
    model: env.CHAT_MODEL,
    messages,
    stream: true,
    options: nativeOptions(options),
  });
  if (!response.body) throw new Error("Ollama stream response had no body");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const parsed = JSON.parse(line) as { message?: { content?: string } };
      if (parsed.message?.content) yield parsed.message.content;
    }
  }
  if (buffer.trim()) {
    const parsed = JSON.parse(buffer) as { message?: { content?: string } };
    if (parsed.message?.content) yield parsed.message.content;
  }
}