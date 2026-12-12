import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { embedBatch } from "../llm/ollama.js";
import type { Chunk } from "../types.js";

/**
 * D4: embeddings with the task prefixes `nomic-embed-text` was trained with.
 * The cache key is a hash of the exact prefixed string, so an unchanged chunk
 * costs zero embed calls on re-ingest — and a chunker/prefix change correctly
 * misses the cache because the string itself changed.
 */
export const DOCUMENT_PREFIX = "search_document: ";
export const QUERY_PREFIX = "search_query: ";

export type EmbedFn = (texts: string[]) => Promise<number[][]>;

export function hashText(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Text actually embedded for a chunk: heading context + body (contextual chunk). */
export function chunkEmbedText(chunk: Chunk): string {
  const { title, section } = chunk.metadata;
  const heading = section === title ? title : `${title} - ${section}`;
  return `${heading}\n${chunk.text}`;
}

export class EmbeddingCache {
  private map = new Map<string, number[]>();

  constructor(readonly path: string) {}

  async load(): Promise<void> {
    try {
      const raw = await readFile(this.path, "utf8");
      const parsed = JSON.parse(raw) as Record<string, number[]>;
      this.map = new Map(Object.entries(parsed));
    } catch {
      this.map = new Map();
    }
  }

  async save(): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });
    await writeFile(this.path, JSON.stringify(Object.fromEntries(this.map)));
  }

  get(hash: string): number[] | undefined {
    return this.map.get(hash);
  }

  set(hash: string, vector: number[]): void {
    this.map.set(hash, vector);
  }

  get size(): number {
    return this.map.size;
  }
}

export type EmbedStats = { total: number; cacheHits: number; embedded: number; embedCalls: number };

export async function embedChunks(
  chunks: Chunk[],
  opts: { embedFn?: EmbedFn; cache?: EmbeddingCache; batchSize?: number } = {},
): Promise<{ vectors: number[][]; stats: EmbedStats }> {
  const embedFn = opts.embedFn ?? embedBatch;
  const batchSize = opts.batchSize ?? 16;
  const cache = opts.cache;
  const hashes = chunks.map((c) => hashText(DOCUMENT_PREFIX + chunkEmbedText(c)));
  const vectors: number[][] = new Array(chunks.length);
  const missIndexes: number[] = [];
  let cacheHits = 0;

  chunks.forEach((_, i) => {
    const cached = cache?.get(hashes[i]!);
    if (cached) {
      vectors[i] = cached;
      cacheHits++;
    } else {
      missIndexes.push(i);
    }
  });

  let embedCalls = 0;
  for (let start = 0; start < missIndexes.length; start += batchSize) {
    const batchIdx = missIndexes.slice(start, start + batchSize);
    const texts = batchIdx.map((i) => DOCUMENT_PREFIX + chunkEmbedText(chunks[i]!));
    const batchVectors = await embedFn(texts);
    embedCalls++;
    batchIdx.forEach((chunkIdx, j) => {
      vectors[chunkIdx] = batchVectors[j]!;
      cache?.set(hashes[chunkIdx]!, batchVectors[j]!);
    });
  }
  if (cache) await cache.save();

  return { vectors, stats: { total: chunks.length, cacheHits, embedded: missIndexes.length, embedCalls } };
}

export async function embedQuery(text: string, embedFn: EmbedFn = embedBatch): Promise<number[]> {
  const [vector] = await embedFn([QUERY_PREFIX + text]);
  return vector!;
}
