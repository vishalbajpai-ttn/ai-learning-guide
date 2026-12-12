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

export type CompleteFn = (
  messages: ChatMessage[],
  options?: NativeOptions,
) => Promise<string>;

function nativeOptions(options?: NativeOptions): Record<string, number> {
  const out: Record<string, number> = {};
  out.temperature = options?.temperature ?? env.LLM_TEMPERATURE;
  if (options?.topP !== undefined) out.top_p = options.topP;
  if (options?.topK !== undefined) out.top_k = options.topK;
  if (options?.numCtx !== undefined) out.num_ctx = options.numCtx;
  if (options?.numPredict !== undefined) out.num_predict = options.numPredict;
  return out;
}

/** Native /api/chat non-streaming — the workhorse for Module 2 prompt patterns. */
export const nativeChat: CompleteFn = async (messages, options) => {
  let response: Response;
  try {
    response = await fetch(`${base}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: env.CHAT_MODEL,
        messages,
        stream: false,
        options: nativeOptions(options),
      }),
      signal: AbortSignal.timeout(300_000),
    });
  } catch (cause) {
    throw new Error(
      `Cannot reach Ollama at ${base}. Is it running? Cause: ${String(cause)}`,
      { cause },
    );
  }
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Ollama POST /api/chat -> ${response.status}: ${text}`);
  }
  const data = (await response.json()) as { message?: { content?: string } };
  return data.message?.content ?? "";
};