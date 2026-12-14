import { describe, expect, it, vi } from "vitest";
import { createChromaTools } from "../src/mcp/chromaTools.js";
import type { StoredChunk } from "../src/ingest/chroma.js";

const hit: StoredChunk = {
  id: "handbook.md:refunds:0",
  document: "Customers may return items within 30 days.",
  metadata: { title: "Handbook", section: "Refunds" },
  distance: 0.2,
};

function deps() {
  return {
    allowedCollections: ["corpus_v1"],
    listCollectionsFn: vi.fn(async () => ["corpus_v1", "other-secrets"]),
    queryFn: vi.fn(async () => [hit]),
    embedFn: vi.fn(async () => [[0.1, 0.2]]),
  };
}

describe("chroma tools allowlist (D66/D67)", () => {
  it("listCollections reveals only allowlisted collections", async () => {
    const tools = createChromaTools(deps());
    await expect(tools.listCollections()).resolves.toEqual(["corpus_v1"]);
  });

  it("queries the default allowlisted collection", async () => {
    const d = deps();
    const tools = createChromaTools(d);
    const hits = await tools.query({ query: "refund window" });
    expect(hits).toHaveLength(1);
    expect(d.queryFn).toHaveBeenCalledWith("corpus_v1", [0.1, 0.2], 5);
  });

  it("rejects a non-allowlisted collection before embedding or querying", async () => {
    const d = deps();
    const tools = createChromaTools(d);
    await expect(tools.query({ query: "anything", collection: "other-secrets" })).rejects.toThrow(/not allowlisted/);
    expect(d.embedFn).not.toHaveBeenCalled();
    expect(d.queryFn).not.toHaveBeenCalled();
  });

  it("coerces string topK from model output", async () => {
    const d = deps();
    const tools = createChromaTools(d);
    await tools.query({ query: "refund", topK: "3" as never });
    expect(d.queryFn).toHaveBeenCalledWith("corpus_v1", [0.1, 0.2], 3);
  });
});
