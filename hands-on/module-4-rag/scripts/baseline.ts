#!/usr/bin/env node
import { chat } from "../src/llm/ollama.js";
import { loadEvalQuestions, normalizeForMatch } from "../src/eval/metrics.js";
import { evalPath, writeResult } from "./_shared.js";

/**
 * D1/D26 baseline: LLM-only answers (NO retrieval) on the seed set.
 * Pass = normalised answer contains the full expected answer text.
 * Strict on purpose: a generic hedging answer that happens to mention a
 * number is not a correct answer about this corpus.
 */
function passes(modelAnswer: string, expected: string): boolean {
  return normalizeForMatch(modelAnswer).includes(normalizeForMatch(expected));
}

async function main(): Promise<void> {
  const seed = (await loadEvalQuestions(evalPath, "seed")).filter((q) => q.expectedSnippet);
  const rows: { id: string; expected: string; got: string; pass: boolean }[] = [];

  for (const q of seed) {
    const got = await chat([{ role: "user", content: q.question }], { temperature: 0.2, numPredict: 128 });
    const pass = passes(got, q.answer);
    rows.push({ id: q.id, expected: q.answer, got: got.replace(/\s+/g, " ").slice(0, 120), pass });
    process.stdout.write(`${pass ? "PASS" : "miss"} ${q.id} expected="${q.answer}" got="${rows[rows.length - 1]!.got}"\n`);
  }

  const passed = rows.filter((r) => r.pass).length;
  const lines = [
    "# D26 — LLM-only baseline on seed set (no retrieval)",
    "",
    `- Score: **${passed}/${rows.length}**`,
    "",
    "| ID | Expected | Model said | Pass |",
    "|----|----------|------------|------|",
    ...rows.map((r) => `| ${r.id} | ${r.expected} | ${r.got.replaceAll("|", "\\|")} | ${r.pass ? "yes" : "no"} |`),
    "",
  ];
  await writeResult("baseline-seed.md", lines.join("\n"));
  process.stdout.write(`Wrote results/baseline-seed.md (${passed}/${rows.length})\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
