#!/usr/bin/env node
import { join } from "node:path";
import { classifyIntent, INTENTS, type Intent } from "../src/agent/router.js";
import { csvEscape, loadJsonl, writeResult } from "./_shared.js";

/** D61: router accuracy on 20 labeled samples (temperature 0). */
type Sample = { question: string; expected: Intent };

async function main(): Promise<void> {
  const samples = await loadJsonl<Sample>(join(process.cwd(), "fixtures", "router-samples.jsonl"));
  const rows: { question: string; expected: Intent; got: Intent; reason: string; ok: boolean }[] = [];

  for (const sample of samples) {
    const verdict = await classifyIntent(sample.question);
    const ok = verdict.intent === sample.expected;
    rows.push({ ...sample, got: verdict.intent, reason: verdict.reason, ok });
    process.stdout.write(`${ok ? "OK  " : "MISS"} expected=${sample.expected} got=${verdict.intent} :: ${sample.question}\n`);
  }

  const perIntent = INTENTS.map((intent) => {
    const subset = rows.filter((r) => r.expected === intent);
    const correct = subset.filter((r) => r.ok).length;
    return { intent, correct, total: subset.length };
  });
  const correctTotal = rows.filter((r) => r.ok).length;

  const csv = [
    "question,expected,got,ok,reason",
    ...rows.map((r) => [csvEscape(r.question), r.expected, r.got, r.ok ? 1 : 0, csvEscape(r.reason)].join(",")),
  ].join("\n");
  await writeResult("router-accuracy.csv", csv + "\n");

  const lines = [
    "# D61 — router accuracy (20 samples, T=0)",
    "",
    `- Overall: **${correctTotal}/${rows.length}**`,
    "",
    "| Intent | Correct | Total |",
    "|--------|---------|-------|",
    ...perIntent.map((p) => `| ${p.intent} | ${p.correct} | ${p.total} |`),
    "",
    "## Misses",
    "",
    ...(rows.filter((r) => !r.ok).length === 0
      ? ["- none"]
      : rows.filter((r) => !r.ok).map((r) => `- expected=${r.expected} got=${r.got} :: ${r.question} (${r.reason})`)),
    "",
  ];
  await writeResult("router-accuracy.md", lines.join("\n"));
  process.stdout.write(`Wrote results/router-accuracy.md + .csv (${correctTotal}/${rows.length} correct)\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
