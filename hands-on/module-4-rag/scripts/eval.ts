#!/usr/bin/env node
import { parseArgs } from "node:util";
import { judgeFaithfulness } from "../src/eval/judge.js";
import { answerLooksCorrect, evaluateRetrieval, loadEvalQuestions } from "../src/eval/metrics.js";
import { askQuestion } from "../src/rag/generate.js";
import { denseRetrieve } from "../src/rag/retrieve.js";
import { evalPath, writeResult } from "./_shared.js";

/**
 * D11 eval: recall@k + MRR over the full set, faithfulness via LLM-as-judge
 * on a subset (--judge=N, default 15), refusal rate on negative questions.
 * Writes results/eval-scores.json (used by eval:gate), eval-recall.md/csv.
 */
async function main(): Promise<void> {
  const { values } = parseArgs({ options: { judge: { type: "string", default: "15" } } });
  const judgeLimit = Number(values.judge);
  const all = await loadEvalQuestions(evalPath);
  const answerable = all.filter((q) => q.expectedSnippet);
  const negatives = all.filter((q) => q.expectRefusal);

  process.stderr.write(`Scoring retrieval on ${answerable.length} answerable questions...\n`);
  const summary = await evaluateRetrieval(
    answerable,
    async (question, k) => denseRetrieve(question, { topK: k }),
    [5, 8],
  );
  const recall8 = summary.recallAt[8] ?? 0;
  const recall5 = summary.recallAt[5] ?? 0;
  process.stdout.write(
    `recall@5=${recall5.toFixed(3)} recall@8=${recall8.toFixed(3)} mrr=${summary.mrr.toFixed(3)}\n`,
  );

  // Generation faithfulness on a subset (LLM-as-judge, D19 rubric reused).
  let faithfulness: number | null = null;
  let answerPassRate: number | null = null;
  let judged = 0;
  if (judgeLimit > 0) {
    let scoreSum = 0;
    let passCount = 0;
    for (const q of answerable.slice(0, judgeLimit)) {
      // Judge sees only the top-4 chunks: with a small local judge model, long
      // id lists caused false "citation not present" verdicts (measured live).
      const hits = (await denseRetrieve(q.question, { topK: 8 })).slice(0, 4);
      const result = await askQuestion(q.question, { topK: 8 });
      const verdict = await judgeFaithfulness({ question: q.question, hits, answer: result.answer });
      scoreSum += verdict.score;
      if (answerLooksCorrect(result.answer, q.answer)) passCount++;
      judged++;
      process.stderr.write(`judge ${q.id}: score=${verdict.score} (${verdict.reason})\n`);
    }
    faithfulness = judged ? scoreSum / judged : null;
    answerPassRate = judged ? passCount / judged : null;
  }

  let refusedCount = 0;
  for (const q of negatives) {
    const result = await askQuestion(q.question, { topK: 8 });
    if (result.refused) refusedCount++;
    process.stderr.write(`negative ${q.id}: refused=${result.refused}\n`);
  }
  const refusalRate = negatives.length ? refusedCount / negatives.length : 0;

  const scores = {
    date: new Date().toISOString(),
    answered: summary.answered,
    recallAt5: recall5,
    recallAt8: recall8,
    mrr: summary.mrr,
    faithfulness,
    answerPassRate,
    judged,
    refusalRate,
    negatives: negatives.length,
  };
  await writeResult("eval-scores.json", JSON.stringify(scores, null, 2));

  const misses = summary.items.filter((s) => !s.hitAtK[8]);
  const lines = [
    "# D11 — retrieval eval (dense, top-k)",
    "",
    `- Answerable: ${scores.answered} · recall@5 **${recall5.toFixed(3)}** · recall@8 **${recall8.toFixed(3)}** · MRR **${summary.mrr.toFixed(3)}**`,
    `- Faithfulness (LLM-as-judge, ${judged} judged): ${faithfulness === null ? "not run" : `**${faithfulness.toFixed(3)}**`} · Deterministic answer pass rate: ${answerPassRate === null ? "not run" : `**${answerPassRate.toFixed(3)}**`}`,
    `- Negative refusal rate: **${refusalRate.toFixed(3)}** (${refusedCount}/${negatives.length})`,
    "",
    `## Misses at k=8 (${misses.length})`,
    "",
    ...misses.map((m) => `- ${m.id} (${m.kind})`),
    "",
  ];
  await writeResult("eval-recall.md", lines.join("\n"));

  const csv = [
    "id,kind,hit_at_5,hit_at_8,reciprocal_rank",
    ...summary.items.map((s) => `${s.id},${s.kind},${s.hitAtK[5] ? 1 : 0},${s.hitAtK[8] ? 1 : 0},${s.reciprocalRank.toFixed(4)}`),
  ].join("\n");
  await writeResult("eval-recall.csv", csv + "\n");

  process.stdout.write(
    `Wrote results/eval-scores.json faithfulness=${faithfulness?.toFixed(3) ?? "n/a"} refusalRate=${refusalRate.toFixed(3)}\n`,
  );
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
