#!/usr/bin/env node
import { loadEvalQuestions } from "../src/eval/metrics.js";
import { TraceRecorder } from "../src/obs/trace.js";
import { askQuestion } from "../src/rag/generate.js";
import { evalPath, writeResult } from "./_shared.js";

/**
 * D45: latency profile — dense vs hybrid(+rewrite) per stage, from spans.
 * The rewrite is the D9 spike chosen for this lab (cheaper than hosting a
 * cross-encoder locally); reranking the top-20 down to 5 is the alternative.
 */
async function main(): Promise<void> {
  const seed = (await loadEvalQuestions(evalPath, "seed")).filter((q) => q.expectedSnippet).slice(0, 5);
  type Row = { id: string; denseMs: number; hybridMs: number; generateMs: number; totalMs: number };
  const rows: Row[] = [];

  for (const q of seed) {
    const denseTrace = new TraceRecorder();
    const dense = await askQuestion(q.question, { topK: 8, trace: denseTrace });
    const hybridTrace = new TraceRecorder();
    const hybrid = await askQuestion(q.question, { topK: 8, hybrid: true, rewrite: true, trace: hybridTrace });
    rows.push({
      id: q.id,
      denseMs: denseTrace.totalsBySpan().get("retrieve") ?? 0,
      hybridMs: hybridTrace.totalsBySpan().get("retrieve") ?? 0,
      generateMs: hybridTrace.totalsBySpan().get("generate") ?? 0,
      totalMs: Math.max(dense.latencyMs, hybrid.latencyMs),
    });
    process.stdout.write(
      `${q.id}: denseRetrieve=${rows[rows.length - 1]!.denseMs}ms hybridRetrieve=${rows[rows.length - 1]!.hybridMs}ms generate=${rows[rows.length - 1]!.generateMs}ms\n`,
    );
  }

  const avg = (pick: (r: Row) => number) => Math.round(rows.reduce((a, r) => a + pick(r), 0) / rows.length);
  const lines = [
    "# D45 — latency profile (per-stage spans, local Ollama)",
    "",
    "| Question | Dense retrieve | Hybrid+rewrite retrieve | Generate | Max total |",
    "|----------|---------------|------------------------|----------|-----------|",
    ...rows.map((r) => `| ${r.id} | ${r.denseMs}ms | ${r.hybridMs}ms | ${r.generateMs}ms | ${r.totalMs}ms |`),
    "",
    `- Averages: dense retrieve ${avg((r) => r.denseMs)}ms · hybrid+rewrite ${avg((r) => r.hybridMs)}ms · generate ${avg((r) => r.generateMs)}ms`,
    "- Generation dominates locally; hybrid retrieval (BM25 is in-memory) costs little, the rewrite LLM call is the extra stage to watch.",
    "",
  ];
  await writeResult("latency-profile.md", lines.join("\n"));
  process.stdout.write("Wrote results/latency-profile.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
