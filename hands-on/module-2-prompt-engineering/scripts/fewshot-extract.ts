#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { extractDaysFewShot } from "../src/prompts/fewShotExtractor.js";
import { getPromptVersion, logPromptVersion } from "../src/prompts/versions.js";

/** D16 demo: few-shot extraction on new texts (not in the examples). */
const TARGETS = [
  { text: "Pre-orders can be cancelled up to 21 days before release.", expected: 21 },
  { text: "The warranty covers defects for 45 days after delivery.", expected: 45 },
  { text: "Office hours are Monday to Friday, 9 to 5.", expected: null },
] as const;

async function main(): Promise<void> {
  logPromptVersion(getPromptVersion("fewshot-extract"), { temperature: 0 });

  const rows: { text: string; expected: number | null; got: number | null; correct: boolean }[] = [];
  for (const target of TARGETS) {
    const { days } = await extractDaysFewShot(target.text);
    const correct = days === target.expected;
    rows.push({ text: target.text, expected: target.expected, got: days, correct });
    process.stdout.write(`${correct ? "OK " : "MISS"} expected=${String(target.expected)} got=${String(days)} :: ${target.text}\n`);
  }

  const correctCount = rows.filter((r) => r.correct).length;
  const lines = [
    "# D16 — few-shot extractor (3 examples in prompt)",
    "",
    `- Accuracy on held-out targets: **${correctCount}/${rows.length}**`,
    "",
    "| Text | Expected | Got | Correct |",
    "|------|----------|-----|---------|",
    ...rows.map(
      (r) => `| ${r.text} | ${String(r.expected)} | ${String(r.got)} | ${r.correct ? "yes" : "no"} |`,
    ),
    "",
  ];
  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "fewshot-extract.md"), lines.join("\n"));
  process.stdout.write(`\nWrote results/fewshot-extract.md (${correctCount}/${rows.length} correct)\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});