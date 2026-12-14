import { env, stripTrailingSlash } from "../config/env.js";

const base = stripTrailingSlash(env.OLLAMA_HOST);

export type EmbedFn = (texts: string[]) => Promise<number[][]>;

/** Batch embeddings via native /api/embed. */
export const embedBatch: EmbedFn = async (texts) => {
  if (texts.length === 0) return [];
  let response: Response;
  try {
    response = await fetch(`${base}/api/embed`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: env.EMBED_MODEL, input: texts }),
      signal: AbortSignal.timeout(120_000),
    });
  } catch (cause) {
    throw new Error(`Cannot reach Ollama at ${base} (/api/embed). Is it running? Cause: ${String(cause)}`, {
      cause,
    });
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Ollama POST /api/embed -> ${response.status}: ${body}`);
  }
  const data = (await response.json()) as { embeddings?: number[][] };
  if (!data.embeddings || data.embeddings.length !== texts.length) {
    throw new Error(`Ollama /api/embed returned ${data.embeddings?.length ?? 0} vectors for ${texts.length} texts`);
  }
  return data.embeddings;
};

export const QUERY_PREFIX = "search_query: ";

export async function embedQuery(text: string, embedFn: EmbedFn = embedBatch): Promise<number[]> {
  const [vector] = await embedFn([QUERY_PREFIX + text]);
  return vector!;
}
