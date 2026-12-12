import { env } from "../config/env.js";
import { ensureCollection, upsert } from "../ingest/chroma.js";
import { chunkLoadedDocs, chunkStats, type ChunkStrategy } from "../ingest/chunking.js";
import { embedChunks, EmbeddingCache, type EmbedFn, type EmbedStats } from "../ingest/embeddings.js";
import { loadDocument } from "../ingest/loaders.js";
import type { TraceRecorder } from "../obs/trace.js";
import type { Chunk } from "../types.js";

/**
 * D12: incremental ingest. Hash-skipped embeddings + stable ids make re-runs
 * cheap and duplicate-free. A file that fails (bad PDF, unsupported type)
 * goes to the dead-letter list instead of stopping the batch.
 */
export type DeadLetter = { path: string; error: string };

export type IngestReport = {
  files: { path: string; documents: number; chunks: number }[];
  totalChunks: number;
  chunkStats: ReturnType<typeof chunkStats>;
  embeddingStats: EmbedStats;
  deadLetter: DeadLetter[];
};

export type UpsertFn = (chunks: Chunk[], vectors: number[][]) => Promise<void>;

export async function ingestFiles(
  paths: string[],
  opts: {
    tenantId?: string;
    corpusVersion?: string;
    strategy?: ChunkStrategy;
    maxTokens?: number;
    collectionName?: string;
    embedFn?: EmbedFn;
    cache?: EmbeddingCache;
    upsertFn?: UpsertFn;
    trace?: TraceRecorder;
  } = {},
): Promise<IngestReport> {
  const collectionName = opts.collectionName ?? env.COLLECTION_NAME;
  const deadLetter: DeadLetter[] = [];
  const perFile: IngestReport["files"] = [];
  const allChunks: Chunk[] = [];

  for (const path of paths) {
    try {
      const docs = opts.trace
        ? await opts.trace.run("load", { path }, () =>
            loadDocument(path, { tenantId: opts.tenantId, corpusVersion: opts.corpusVersion }),
          )
        : await loadDocument(path, { tenantId: opts.tenantId, corpusVersion: opts.corpusVersion });
      const chunks = chunkLoadedDocs(docs, opts.strategy ?? "recursive", opts.maxTokens ?? 512);
      perFile.push({ path, documents: docs.length, chunks: chunks.length });
      allChunks.push(...chunks);
    } catch (error) {
      deadLetter.push({ path, error: error instanceof Error ? error.message : String(error) });
    }
  }

  const embed = async () =>
    embedChunks(allChunks, { embedFn: opts.embedFn, cache: opts.cache });
  const { vectors, stats } = opts.trace
    ? await opts.trace.run("embed", { chunks: allChunks.length }, embed)
    : await embed();

  const doUpsert = async () => {
    if (allChunks.length === 0) return;
    if (opts.upsertFn) {
      await opts.upsertFn(allChunks, vectors);
      return;
    }
    const collection = await ensureCollection(collectionName, "cosine");
    for (let start = 0; start < allChunks.length; start += 64) {
      const batch = allChunks.slice(start, start + 64);
      await upsert(collection.id, {
        ids: batch.map((c) => c.id),
        documents: batch.map((c) => c.text),
        embeddings: vectors.slice(start, start + 64),
        metadatas: batch.map((c) => ({ ...c.metadata })),
      });
    }
  };
  if (opts.trace) {
    await opts.trace.run("upsert", { collection: collectionName, chunks: allChunks.length }, doUpsert);
  } else {
    await doUpsert();
  }

  return {
    files: perFile,
    totalChunks: allChunks.length,
    chunkStats: chunkStats(allChunks),
    embeddingStats: stats,
    deadLetter,
  };
}
