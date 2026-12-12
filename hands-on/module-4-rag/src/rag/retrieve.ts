import { env } from "../config/env.js";
import { ensureCollection, getAllChunks, queryTop, type StoredChunk } from "../ingest/chroma.js";
import { embedQuery, type EmbedFn } from "../ingest/embeddings.js";
import type { RetrievedChunk } from "../types.js";

export type QueryFn = (
  collectionId: string,
  embedding: number[],
  nResults: number,
  where?: Record<string, string>,
) => Promise<StoredChunk[]>;

export function toRetrieved(stored: StoredChunk[]): RetrievedChunk[] {
  return stored.map((s) => ({ id: s.id, text: s.document, distance: s.distance, metadata: s.metadata }));
}

export function whereForTenant(tenantId?: string): Record<string, string> | undefined {
  // Stored metadata key is `tenantId` (see types.ts) — the where clause must match it exactly.
  return tenantId ? { tenantId } : undefined;
}

/** D6: dense retrieval. Query is embedded with the same model + search_query prefix. */
export async function denseRetrieve(
  question: string,
  opts: {
    topK?: number;
    tenantId?: string;
    collectionName?: string;
    embedFn?: EmbedFn;
    queryFn?: QueryFn;
  } = {},
): Promise<RetrievedChunk[]> {
  const collectionName = opts.collectionName ?? env.COLLECTION_NAME;
  const topK = opts.topK ?? 8;
  const embedding = await embedQuery(question, opts.embedFn);
  const queryFn = opts.queryFn ?? queryTop;
  // Injected queryFn (tests) skips the real collection lookup.
  const collectionId = opts.queryFn
    ? "test-collection"
    : (await ensureCollection(collectionName, "cosine")).id;
  return toRetrieved(await queryFn(collectionId, embedding, topK, whereForTenant(opts.tenantId)));
}

/** All stored chunks (for the in-memory BM25 index, D9). */
export async function fetchAllChunks(
  collectionName: string = env.COLLECTION_NAME,
): Promise<RetrievedChunk[]> {
  const collection = await ensureCollection(collectionName, "cosine");
  return toRetrieved(await getAllChunks(collection.id));
}
