import { describe, expect, it, vi } from "vitest";
import { askQuestion, looksLikeRefusal } from "../src/rag/generate.js";
import type { StoredChunk } from "../src/ingest/chroma.js";

const hit = (distance: number): StoredChunk => ({
  id: "handbook.md:refunds:0",
  document: "Customers may return items within 30 days.",
  metadata: { title: "Handbook", section: "Refunds" },
  distance,
});

const deps = (completeText: string | string[], distance = 0.1) => {
  const texts = Array.isArray(completeText) ? completeText : [completeText];
  let call = 0;
  return {
    embedFn: async () => [[0.1, 0.2]],
    queryFn: async () => [hit(distance)],
    completeFn: vi.fn(async () => texts[Math.min(call++, texts.length - 1)]!),
  };
};

describe("askQuestion refusals (D8)", () => {
  it("refuses without generating when the best hit is beyond the distance cutoff", async () => {
    const d = deps("should not be called", 0.95);
    const result = await askQuestion("Unrelated question?", {}, d);
    expect(result.refused).toBe(true);
    expect(d.completeFn).not.toHaveBeenCalled();
  });

  it("flags a textual refusal even when retrieval returned hits", async () => {
    const d = deps("I don't know — that is not in the provided documents.");
    const result = await askQuestion("Mars office address?", {}, d);
    expect(result.refused).toBe(true);
    expect(looksLikeRefusal(result.answer)).toBe(true);
  });
});

describe("askQuestion citation repair (D8)", () => {
  it("retries once when the answer has no citations, then accepts the fix", async () => {
    const d = deps([
      "The window is 30 days.",
      "The window is 30 days. [handbook.md:refunds:0]",
    ]);
    const result = await askQuestion("Refund window?", {}, d);
    expect(d.completeFn).toHaveBeenCalledTimes(2);
    expect(result.unknownCitations).toEqual([]);
    expect(result.refused).toBe(false);
  });

  it("does not retry when citations are already valid", async () => {
    const d = deps("The window is 30 days. [handbook.md:refunds:0]");
    const result = await askQuestion("Refund window?", {}, d);
    expect(d.completeFn).toHaveBeenCalledTimes(1);
    expect(result.unknownCitations).toEqual([]);
  });
});
