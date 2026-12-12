import { env } from "../config/env.js";
import type { EmbedFn } from "../ingest/embeddings.js";
import { chat, chatStream, type CompleteFn } from "../llm/ollama.js";
import type { TraceRecorder } from "../obs/trace.js";
import type { AskResult, RetrievedChunk } from "../types.js";
import { hybridRetrieve, rewriteQuery } from "./hybrid.js";
import { assembleMessages, validateCitations } from "./prompt.js";
import { denseRetrieve, type QueryFn } from "./retrieve.js";

/**
 * D8: grounded generation. Retrieval runs first; when nothing trustworthy
 * comes back the answer is a refusal, never a guess from model weights.
 */
export type AskDeps = {
  completeFn?: CompleteFn;
  embedFn?: EmbedFn;
  queryFn?: QueryFn;
};

export type AskOptions = {
  topK?: number;
  /** Pin per call (tests use 0 for reproducibility); default env LLM_TEMPERATURE. */
  temperature?: number;
  tenantId?: string;
  collectionName?: string;
  hybrid?: boolean;
  rewrite?: boolean;
  /** Cosine-distance cutoff for the best dense hit (heuristic; measure on eval). */
  maxDistance?: number;
  maxContextTokens?: number;
  trace?: TraceRecorder;
};

const REFUSAL = "I don't know — that is not in the provided documents.";

const REFUSAL_TEXT = /don'?t know|not in the provided documents|not in the documents|not in the corpus/i;

/** The model can also refuse in text even when retrieval returned hits. */
export function looksLikeRefusal(answer: string): boolean {
  return REFUSAL_TEXT.test(answer);
}

async function retrieveForAsk(
  question: string,
  opts: AskOptions,
  deps: AskDeps,
): Promise<RetrievedChunk[]> {
  let effectiveQuestion = question;
  if (opts.rewrite) {
    const complete = deps.completeFn ?? chat;
    effectiveQuestion = opts.trace
      ? await opts.trace.run("rewrite", {}, () => rewriteQuery(question, complete))
      : await rewriteQuery(question, complete);
  }
  const doRetrieve = () =>
    opts.hybrid
      ? hybridRetrieve(effectiveQuestion, {
          topK: opts.topK,
          tenantId: opts.tenantId,
          collectionName: opts.collectionName,
          embedFn: deps.embedFn,
        })
      : denseRetrieve(effectiveQuestion, {
          topK: opts.topK,
          tenantId: opts.tenantId,
          collectionName: opts.collectionName,
          embedFn: deps.embedFn,
          queryFn: deps.queryFn,
        });
  return opts.trace ? opts.trace.run("retrieve", { topK: opts.topK ?? 8 }, doRetrieve) : doRetrieve();
}

function isWeakRetrieval(hits: RetrievedChunk[], opts: AskOptions): boolean {
  if (hits.length === 0) return true;
  if (opts.hybrid) return false;
  const best = hits[0]?.distance;
  const cutoff = opts.maxDistance ?? 0.85;
  return best !== null && best !== undefined && best > cutoff;
}

export async function askQuestion(
  question: string,
  opts: AskOptions = {},
  deps: AskDeps = {},
): Promise<AskResult> {
  const started = Date.now();
  const complete = deps.completeFn ?? chat;
  const hits = await retrieveForAsk(question, opts, deps);

  if (isWeakRetrieval(hits, opts)) {
    return {
      answer: REFUSAL,
      sources: [],
      model: env.CHAT_MODEL,
      latencyMs: Date.now() - started,
      refused: true,
      unknownCitations: [],
    };
  }

  const { messages, usedHits } = assembleMessages(question, hits, opts.maxContextTokens);
  const generate = (msgs: typeof messages) =>
    complete(msgs, { temperature: opts.temperature ?? env.LLM_TEMPERATURE, numPredict: 512 });
  let answer = opts.trace
    ? await opts.trace.run("generate", {}, () => generate(messages))
    : await generate(messages);

  // One capped repair retry when citations are missing or invented (D18 pattern).
  let { cited, unknown } = validateCitations(answer, usedHits);
  if (!looksLikeRefusal(answer) && (unknown.length > 0 || cited.length === 0)) {
    const repairMessages = [
      ...messages,
      { role: "assistant" as const, content: answer },
      {
        role: "user" as const,
        content:
          `Your previous answer had invalid citations (unknown: ${unknown.join(", ") || "none"}; cited: ${cited.join(", ") || "none"}). ` +
          `Rewrite the answer citing only these chunk ids exactly as written: ${usedHits.map((h) => `[${h.id}]`).join(" ")}.`,
      },
    ];
    answer = opts.trace
      ? await opts.trace.run("generate_repair", {}, () => generate(repairMessages))
      : await generate(repairMessages);
    ({ unknown } = validateCitations(answer, usedHits));
  }

  return {
    answer,
    sources: usedHits.map((h) => ({
      id: h.id,
      snippet: h.text.slice(0, 240),
      metadata: h.metadata,
    })),
    model: env.CHAT_MODEL,
    latencyMs: Date.now() - started,
    refused: looksLikeRefusal(answer),
    unknownCitations: unknown,
  };
}

/**
 * Streaming variant (D42): yields answer deltas; refusal is yielded whole.
 * Note: deps.completeFn is intentionally not used here — streaming needs the
 * live transport (chatStream), so mocks cannot substitute it.
 */
export async function* streamAsk(
  question: string,
  opts: AskOptions = {},
  deps: AskDeps = {},
): AsyncGenerator<string> {
  const hits = await retrieveForAsk(question, opts, deps);
  if (isWeakRetrieval(hits, opts)) {
    yield REFUSAL;
    return;
  }
  const { messages } = assembleMessages(question, hits, opts.maxContextTokens);
  yield* chatStream(messages, { temperature: env.LLM_TEMPERATURE, numPredict: 512 });
}
