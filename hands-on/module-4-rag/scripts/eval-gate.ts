#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { writeResult, resultsDir } from "./_shared.js";

/**
 * D11 CI gate: first run records results/baseline-scores.json from the
 * current eval-scores.json. Later runs fail when a metric drops more than
 * the tolerance below the recorded baseline (regression protection).
 */
const KEYS = ["recallAt5", "recallAt8", "mrr", "faithfulness", "answerPassRate", "refusalRate"] as const;
// Faithfulness is judged on a small subset (15) with a local model, so one
// flipped answer swings it by ~0.07. Its tolerance is wider on purpose;
// retrieval metrics (52 questions, deterministic) keep the tight tolerance.
const TOLERANCE: Record<(typeof KEYS)[number], number> = {
  recallAt5: 0.02,
  recallAt8: 0.02,
  mrr: 0.02,
  faithfulness: 0.1,
  answerPassRate: 0.1,
  refusalRate: 0.02,
};
type Scores = Record<(typeof KEYS)[number], number | null> & { date?: string };

async function readJson(name: string): Promise<Scores | null> {
  try {
    return JSON.parse(await readFile(join(resultsDir, name), "utf8")) as Scores;
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const current = await readJson("eval-scores.json");
  if (!current) {
    process.stderr.write("No results/eval-scores.json — run `npm run eval` first.\n");
    process.exit(1);
  }
  const baselinePath = join(resultsDir, "baseline-scores.json");
  const baseline = await readJson("baseline-scores.json");
  if (!baseline) {
    await writeResult("baseline-scores.json", JSON.stringify(current, null, 2));
    process.stdout.write(`Baseline recorded at ${baselinePath} — future eval runs are gated against it.\n`);
    return;
  }
  const failures: string[] = [];
  for (const key of KEYS) {
    const now = current[key];
    const base = baseline[key];
    if (now === null || base === null || now === undefined || base === undefined) continue;
    if (now < base - TOLERANCE[key]) {
      failures.push(`${key}: ${now.toFixed(3)} < baseline ${base.toFixed(3)} - ${TOLERANCE[key]}`);
    }
  }
  if (failures.length > 0) {
    process.stderr.write(`EVAL GATE FAILED:\n${failures.map((f) => `  - ${f}`).join("\n")}\n`);
    process.exit(1);
  }
  process.stdout.write("Eval gate passed (within tolerance of baseline).\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
