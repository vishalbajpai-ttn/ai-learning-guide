import { describe, expect, it } from "vitest";
import { answerLooksCorrect, chunkMatchesSnippet, evaluateRetrieval, normalizeForMatch } from "../src/eval/metrics.js";
import type { EvalQuestion } from "../src/types.js";

const items: EvalQuestion[] = [
  { id: "a", kind: "fact", question: "qa", answer: "30 days", expectedSnippet: "within 30 days" },
  { id: "b", kind: "fact", question: "qb", answer: "14 days", expectedSnippet: "within 14 days" },
  { id: "n", kind: "negative", question: "qn", answer: "-", expectRefusal: true },
];

describe("eval metrics (D11)", () => {
  it("normalises case and punctuation for snippet matching", () => {
    expect(normalizeForMatch("Within 30-Days!")).toBe("within 30 days");
    expect(chunkMatchesSnippet("return within 30 days of purchase", "within 30 days")).toBe(true);
    expect(chunkMatchesSnippet("return within 14 days", "within 30 days")).toBe(false);
  });

  it("computes recall@k and MRR by hand-checked cases", async () => {
    const retrieve = async (question: string) =>
      question === "qa"
        ? [{ text: "unrelated" }, { text: "return within 30 days now" }]
        : [{ text: "nothing relevant" }];
    const summary = await evaluateRetrieval(items, retrieve, [1, 2]);
    expect(summary.answered).toBe(2);
    expect(summary.recallAt[1]).toBe(0);
    expect(summary.recallAt[2]).toBe(0.5);
    // Item a ranks 2nd (RR 0.5), item b misses (0): MRR = 0.25.
    expect(summary.mrr).toBeCloseTo(0.25);
  });

  it("checks answers deterministically by token overlap", () => {
    expect(answerLooksCorrect("The window is 30 days from the purchase date.", "30 days from purchase")).toBe(true);
    expect(answerLooksCorrect("I don't know.", "30 days from purchase")).toBe(false);
    expect(answerLooksCorrect("SCIM is available on Team and Enterprise plans.", "Team and Enterprise")).toBe(true);
  });
});
