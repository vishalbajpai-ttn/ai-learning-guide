import { z } from "zod";
import { getCollectionId, listCollections, queryTop, type StoredChunk } from "../ingest/chroma.js";
import { embedQuery, type EmbedFn } from "../llm/ollama.js";
import { redactSecrets } from "./security.js";

/**
 * D66: Chroma tools, read-only. Collection access is enforced against an
 * allowlist BEFORE any embedding or Chroma call happens — the model can ask
 * for any collection name; the server decides which ones exist for it.
 */
export const QueryArgs = z.object({
  query: z.string().trim().min(1).max(500).describe("Natural-language search query"),
  collection: z.string().trim().min(1).optional().describe("Collection name (must be allowlisted); default is the first allowlisted collection"),
  topK: z.coerce.number().int().min(1).max(20).default(5).describe("How many chunks to return (1-20)"),
});
export type QueryInput = z.input<typeof QueryArgs>;

export type ListCollectionsFn = () => Promise<string[]>;
export type QueryFn = (collection: string, embedding: number[], topK: number) => Promise<StoredChunk[]>;

export type ChromaToolDeps = {
  allowedCollections: string[];
  listCollectionsFn?: ListCollectionsFn;
  queryFn?: QueryFn;
  embedFn?: EmbedFn;
};

async function defaultQuery(collection: string, embedding: number[], topK: number): Promise<StoredChunk[]> {
  const id = await getCollectionId(collection);
  if (!id) throw new Error(`Collection not found: ${collection}`);
  return queryTop(id, embedding, topK);
}

export function createChromaTools(deps: ChromaToolDeps) {
  const allowed = deps.allowedCollections;
  const listFn = deps.listCollectionsFn ?? (async () => (await listCollections()).map((c) => c.name));
  const queryFn = deps.queryFn ?? defaultQuery;

  function assertAllowed(collection: string): void {
    if (!allowed.includes(collection)) {
      throw new Error(`Collection "${collection}" is not allowlisted. Allowed: ${allowed.join(", ")}.`);
    }
  }

  return {
    allowedCollections: allowed,

    async listCollections(): Promise<string[]> {
      const present = await listFn();
      // Only reveal allowlisted collections, even though the server holds more.
      return present.filter((name) => allowed.includes(name));
    },

    async query(input: QueryInput): Promise<StoredChunk[]> {
      const parsed = QueryArgs.parse(input);
      const collection = parsed.collection ?? allowed[0];
      if (!collection) throw new Error("No collections are allowlisted (MCP_ALLOW_COLLECTIONS is empty)");
      assertAllowed(collection);
      const embedding = await embedQuery(parsed.query, deps.embedFn);
      return queryFn(collection, embedding, parsed.topK);
    },
  };
}

export function formatHits(hits: StoredChunk[]): string {
  if (hits.length === 0) return "No matching chunks found.";
  return hits
    .map((h) => {
      const flat = redactSecrets(h.document.replace(/\s+/g, " ").trim());
      const snippet = flat.length > 400 ? `${flat.slice(0, 400)}...` : flat;
      return `[${h.id}] (${h.metadata.title ?? ""} - ${h.metadata.section ?? ""}) ${snippet}`;
    })
    .join("\n\n");
}
