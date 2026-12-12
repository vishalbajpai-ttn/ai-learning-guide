import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { chunkLoadedDocs } from "../src/ingest/chunking.js";
import { chunkEmbedText, embedChunks, EmbeddingCache, hashText } from "../src/ingest/embeddings.js";
import type { LoadedDoc } from "../src/types.js";

const doc: LoadedDoc = {
  text: "Customers may return items within 30 days of purchase.",
  metadata: {
    source: "handbook.md",
    title: "Handbook",
    section: "Refunds",
    docType: "markdown",
    tenantId: "default",
    corpusVersion: "v1",
  },
};

describe("embedding cache (D4)", () => {
  it("does not duplicate the title when section equals title (intro chunk)", () => {
    const intro: LoadedDoc = { ...doc, metadata: { ...doc.metadata, section: "Handbook" } };
    const [chunk] = chunkLoadedDocs([intro], "recursive", 512);
    expect(chunkEmbedText(chunk!)).toBe("Handbook\nCustomers may return items within 30 days of purchase.");
  });

  it("hashes text deterministically and prefix changes the hash", () => {
    expect(hashText("search_document: hello")).toBe(hashText("search_document: hello"));
    expect(hashText("search_document: hello")).not.toBe(hashText("search_query: hello"));
    expect(hashText("hello")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("second run over unchanged chunks makes zero embed calls", async () => {
    const dir = await mkdtemp(join(tmpdir(), "rag-cache-"));
    const cache = new EmbeddingCache(join(dir, "embeddings.json"));
    await cache.load();
    const chunks = chunkLoadedDocs([doc], "recursive", 512);
    const embedFn = vi.fn(async (texts: string[]) => texts.map(() => [0.1, 0.2, 0.3]));

    const first = await embedChunks(chunks, { cache, embedFn });
    expect(first.stats.embedded).toBe(chunks.length);
    expect(embedFn).toHaveBeenCalledTimes(1);

    const second = await embedChunks(chunks, { cache, embedFn });
    expect(second.stats.cacheHits).toBe(chunks.length);
    expect(second.stats.embedded).toBe(0);
    expect(embedFn).toHaveBeenCalledTimes(1); // unchanged: no new calls
    expect(second.vectors).toEqual(first.vectors);
  });
});
