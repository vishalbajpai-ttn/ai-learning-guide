import { env, stripTrailingSlash } from "./config/env.js";

const base = stripTrailingSlash(env.OLLAMA_HOST);

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      signal: AbortSignal.timeout(120_000),
    });
  } catch (cause) {
    throw new Error(
      `Cannot reach Ollama at ${base} (${path}). Is it running? Cause: ${String(cause)}`,
      { cause },
    );
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Ollama ${init?.method ?? "GET"} ${path} -> ${response.status}: ${body}`);
  }
  return response.json();
}

/** Ollama tags say `llama3.2:latest`; users will write `llama3.2`. */
export function hasModel(modelNames: string[], wanted: string): boolean {
  return modelNames.some(
    (name) => name === wanted || name.startsWith(`${wanted}:`),
  );
}

export async function listModelNames(): Promise<string[]> {
  const data = (await requestJson("/api/tags")) as {
    models?: { name: string }[];
  };
  return (data.models ?? []).map((m) => m.name);
}

/** Non-streaming chat, Ollama native API (D01/D07 mental model). */
export async function chatOnce(prompt: string): Promise<string> {
  const data = (await requestJson("/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: env.CHAT_MODEL,
      messages: [{ role: "user", content: prompt }],
      stream: false,
    }),
  })) as { message?: { content?: string } };
  return data.message?.content ?? "";
}

/** Batch embed via Ollama `/api/embed` (D04; revisited properly in D31). */
export async function embedTexts(texts: string[]): Promise<number[][]> {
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

export async function embedText(text: string): Promise<number[]> {
  const [embedding] = await embedTexts([text]);
  return embedding!;
}