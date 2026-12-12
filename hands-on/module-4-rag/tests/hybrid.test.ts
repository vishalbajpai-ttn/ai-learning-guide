import { describe, expect, it } from "vitest";
import { Bm25Index, reciprocalRankFusion } from "../src/rag/hybrid.js";

const chunks = [
  { id: "c1", text: "Customers may return items within 30 days of purchase." },
  { id: "c2", text: "Error PAY-402 means the card was declined for insufficient funds." },
  { id: "c3", text: "Error PAY-410 means the card on file has expired." },
  { id: "c4", text: "Shipping takes 3 to 5 business days after dispatch." },
];

describe("BM25 (D9)", () => {
  it("finds the exact-token chunk first", () => {
    const index = new Bm25Index(chunks);
    expect(index.search("PAY-402 insufficient funds", 4)[0]!.id).toBe("c2");
    expect(index.search("PAY-410 expired", 4)[0]!.id).toBe("c3");
  });

  it("returns empty for terms absent from the corpus", () => {
    const index = new Bm25Index(chunks);
    expect(index.search("zebra quantum", 4)).toEqual([]);
  });
});

describe("reciprocal rank fusion (D9)", () => {
  it("rewards ids ranked highly by both lists", () => {
    // dense ranks a > b > c; sparse ranks b > c > d. b appears near top of both.
    const fused = reciprocalRankFusion([
      ["a", "b", "c"],
      ["b", "c", "d"],
    ]);
    expect(fused[0]!.id).toBe("b");
    expect(fused.map((f) => f.id)).toEqual(expect.arrayContaining(["a", "b", "c", "d"]));
  });

  it("matches hand-computed RRF scores with k=60", () => {
    const fused = reciprocalRankFusion([["x"]], 60);
    expect(fused).toEqual([{ id: "x", score: 1 / 61 }]);
  });
});
