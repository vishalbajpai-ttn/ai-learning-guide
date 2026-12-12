import type { EvalQuestion } from "../types.js";

/**
 * D11: retrieval metrics. A hit means a retrieved chunk's text contains the
 * question's expected snippet (whitespace/punctuation normalised).
 */
export function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function chunkMatchesSnippet(chunkText: string, snippet: string): boolean {
  return normalizeForMatch(chunkText).includes(normalizeForMatch(snippet));
}

export type ScoredItem = {
  id: string;
  kind: EvalQuestion["kind"];
  hitAtK: Record<number, boolean>;
  reciprocalRank: number;
};

export type RetrievalSummary = {
  items: ScoredItem[];
  recallAt: Record<number, number>;
  mrr: number;
  answered: number;
};

/**
 * Evaluate a retrieve function.
 * retrieve(question, k) must return up to k chunk texts, best first.
 * Negative items (no snippet) are excluded from recall/MRR.
 */
export async function evaluateRetrieval(
  items: EvalQuestion[],
  retrieve: (question: string, k: number) => Promise<{ text: string }[]>,
  ks: number[] = [5, 8],
): Promise<RetrievalSummary> {
  const maxK = Math.max(...ks);
  const answered = items.filter((i) => i.expectedSnippet);
  const scored: ScoredItem[] = [];
  for (const item of answered) {
    const hits = await retrieve(item.question, maxK);
    const hitAtK: Record<number, boolean> = {};
    for (const k of ks) {
      hitAtK[k] = hits.slice(0, k).some((h) => chunkMatchesSnippet(h.text, item.expectedSnippet!));
    }
    const rankIdx = hits.findIndex((h) => chunkMatchesSnippet(h.text, item.expectedSnippet!));
    scored.push({
      id: item.id,
      kind: item.kind,
      hitAtK,
      reciprocalRank: rankIdx >= 0 ? 1 / (rankIdx + 1) : 0,
    });
  }
  const recallAt: Record<number, number> = {};
  for (const k of ks) {
    recallAt[k] = scored.length
      ? scored.filter((s) => s.hitAtK[k]).length / scored.length
      : 0;
  }
  return {
    items: scored,
    recallAt,
    mrr: scored.length ? scored.reduce((a, s) => a + s.reciprocalRank, 0) / scored.length : 0,
    answered: scored.length,
  };
}

/**
 * Deterministic answer check (no LLM): pass when at least 70% of the expected
 * answer's content tokens appear in the model answer. This is the stable
 * correctness signal next to the noisy LLM-as-judge faithfulness score.
 */
export function answerLooksCorrect(answer: string, expected: string): boolean {
  const normAnswer = new Set(normalizeForMatch(answer).split(" "));
  const tokens = normalizeForMatch(expected).split(" ").filter((t) => t.length > 2 || /\d/.test(t));
  if (tokens.length === 0) return normalizeForMatch(answer).includes(normalizeForMatch(expected));
  const present = tokens.filter((t) => normAnswer.has(t)).length;
  return present / tokens.length >= 0.7;
}

/** Load eval/questions.jsonl, optionally only the seed subset. */
export async function loadEvalQuestions(
  path: string,
  set?: "seed" | "full",
): Promise<EvalQuestion[]> {
  const { readFile } = await import("node:fs/promises");
  const raw = await readFile(path, "utf8");
  const all = raw
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .map((l) => JSON.parse(l) as EvalQuestion);
  return set ? all.filter((q) => (q.set ?? "full") === set) : all;
}
