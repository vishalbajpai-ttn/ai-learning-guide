import { embedQuery, type EmbedFn } from "../ingest/embeddings.js";
import { ensureCollection, getAllChunks, queryTop } from "../ingest/chroma.js";
import { env } from "../config/env.js";
import type { CompleteFn } from "../llm/ollama.js";
import type { RetrievedChunk } from "../types.js";
import { toRetrieved, whereForTenant } from "./retrieve.js";

/**
 * D9: hybrid retrieval. BM25 catches exact tokens (SKUs, error codes) that
 * dense vectors miss; reciprocal rank fusion merges the two ranked lists by
 * rank only — BM25 scores and cosine distances are different units and must
 * never be added together.
 */

export function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

export class Bm25Index {
  private readonly docs: { id: string; tokens: string[] }[] = [];
  private readonly df = new Map<string, number>();
  private avgLen = 0;

  constructor(chunks: { id: string; text: string }[]) {
    let totalLen = 0;
    for (const chunk of chunks) {
      const tokens = tokenize(chunk.text);
      this.docs.push({ id: chunk.id, tokens });
      totalLen += tokens.length;
      for (const term of new Set(tokens)) {
        this.df.set(term, (this.df.get(term) ?? 0) + 1);
      }
    }
    this.avgLen = chunks.length ? totalLen / chunks.length : 0;
  }

  search(query: string, k: number): { id: string; score: number }[] {
    const k1 = 1.5;
    const b = 0.75;
    const n = this.docs.length;
    if (n === 0) return [];
    const queryTerms = [...new Set(tokenize(query))];
    const scored = this.docs.map((doc) => {
      let score = 0;
      const freq = new Map<string, number>();
      for (const t of doc.tokens) freq.set(t, (freq.get(t) ?? 0) + 1);
      for (const term of queryTerms) {
        const f = freq.get(term) ?? 0;
        if (f === 0) continue;
        const df = this.df.get(term) ?? 0;
        const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
        const denom = f + k1 * (1 - b + (b * doc.tokens.length) / (this.avgLen || 1));
        score += idf * ((f * (k1 + 1)) / denom);
      }
      return { id: doc.id, score };
    });
    return scored
      .filter((s) => s.score > 0)
      .sort((a, b2) => b2.score - a.score)
      .slice(0, k);
  }
}

/** Reciprocal rank fusion: score(id) = sum over lists of 1 / (k + rank). */
export function reciprocalRankFusion(rankings: string[][], k = 60): { id: string; score: number }[] {
  const scores = new Map<string, number>();
  for (const ranking of rankings) {
    ranking.forEach((id, idx) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + idx + 1));
    });
  }
  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}

const REWRITE_SYSTEM =
  "Rewrite the user's follow-up question as a standalone search query using the conversation context. " +
  "Output only the rewritten query, no explanation.";

/** Query rewriting (D9 spike): vague follow-ups become searchable standalone queries. */
export async function rewriteQuery(
  question: string,
  complete: CompleteFn,
): Promise<string> {
  try {
    const rewritten = (
      await complete(
        [
          { role: "system", content: REWRITE_SYSTEM },
          { role: "user", content: question },
        ],
        { temperature: 0, numPredict: 64 },
      )
    ).trim().split("\n")[0]?.trim();
    return rewritten && rewritten.length > 0 ? rewritten : question;
  } catch {
    return question;
  }
}

export async function hybridRetrieve(
  question: string,
  opts: {
    topK?: number;
    tenantId?: string;
    collectionName?: string;
    embedFn?: EmbedFn;
  } = {},
): Promise<RetrievedChunk[]> {
  const collectionName = opts.collectionName ?? env.COLLECTION_NAME;
  const topK = opts.topK ?? 8;
  const pool = Math.max(topK * 3, 20);
  const collection = await ensureCollection(collectionName, "cosine");
  const all = toRetrieved(await getAllChunks(collection.id));
  const byId = new Map(all.map((c) => [c.id, c]));

  const embedding = await embedQuery(question, opts.embedFn);
  const denseHits = await queryTop(collection.id, embedding, pool, whereForTenant(opts.tenantId));

  const tenantScoped = opts.tenantId ? all.filter((c) => c.metadata.tenantId === opts.tenantId) : all;
  const bm25 = new Bm25Index(tenantScoped);
  const bm25Hits = bm25.search(question, pool);

  const fused = reciprocalRankFusion([
    denseHits.map((h) => h.id),
    bm25Hits.map((h) => h.id),
  ]);

  const denseDistance = new Map(denseHits.map((h) => [h.id, h.distance]));
  const out: RetrievedChunk[] = [];
  for (const hit of fused) {
    const chunk = byId.get(hit.id);
    if (!chunk) continue;
    out.push({ ...chunk, distance: denseDistance.get(hit.id) ?? null });
    if (out.length >= topK) break;
  }
  return out;
}
