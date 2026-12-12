import { describe, expect, it } from "vitest";
import { chunkFixed, chunkLoadedDocs, chunkRecursive, chunkStats, estimateTokens } from "../src/ingest/chunking.js";
import type { LoadedDoc } from "../src/types.js";

const doc: LoadedDoc = {
  text: "First paragraph about refunds. It has two sentences.\n\nSecond paragraph about shipping. It also has two sentences here.",
  metadata: {
    source: "handbook.md",
    title: "Handbook",
    section: "Refunds and Returns",
    docType: "markdown",
    tenantId: "default",
    corpusVersion: "v1",
  },
};

describe("chunking (D3)", () => {
  it("estimates tokens roughly as chars/4", () => {
    expect(estimateTokens("")).toBe(0);
    expect(estimateTokens("abcd")).toBe(1);
    expect(estimateTokens("a".repeat(41))).toBe(11);
  });

  it("fixed chunking produces bounded windows with increasing offsets", () => {
    const chunks = chunkFixed("word ".repeat(400), 50, 10);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(estimateTokens(c.text)).toBeLessThanOrEqual(51);
    const offsets = chunks.map((c) => c.startOffset);
    expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
  });

  it("recursive chunking keeps short paragraphs whole", () => {
    const chunks = chunkRecursive(doc.text, 512);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]!.text).toContain("First paragraph about refunds.");
    expect(chunks[0]!.text).toContain("Second paragraph about shipping.");
  });

  it("recursive chunking splits oversize paragraphs by sentence", () => {
    const long = Array.from({ length: 20 }, (_, i) => `Sentence number ${i} talks about billing invoices and receipts.`).join(" ");
    const chunks = chunkRecursive(long, 40);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(estimateTokens(c.text)).toBeLessThanOrEqual(45);
  });

  it("chunkLoadedDocs builds stable source:section:offset ids", () => {
    const chunks = chunkLoadedDocs([doc], "recursive", 512);
    expect(chunks[0]!.id).toBe("handbook.md:refunds-and-returns:0");
    expect(chunks[0]!.metadata.section).toBe("Refunds and Returns");
    expect(chunks[0]!.metadata.chunkIndex).toBe("0");
    const again = chunkLoadedDocs([doc], "recursive", 512);
    expect(again.map((c) => c.id)).toEqual(chunks.map((c) => c.id));
  });

  it("chunkStats summarises sizes", () => {
    const stats = chunkStats(chunkLoadedDocs([doc], "fixed", 512));
    expect(stats.count).toBeGreaterThan(0);
    expect(stats.maxTokens).toBeGreaterThanOrEqual(stats.avgTokens);
  });
});
