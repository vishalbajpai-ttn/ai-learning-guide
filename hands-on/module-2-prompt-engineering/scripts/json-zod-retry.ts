#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { extractProduct } from "../src/prompts/jsonZodRetry.js";
import { getPromptVersion, logPromptVersion } from "../src/prompts/versions.js";

/** D18 demo: schema-in-prompt JSON + Zod validation, capped repair retry. */
const TARGETS = [
  {
    text: "Widget Pro costs 49 dollars and is in stock.",
    expected: { name: "Widget Pro", price: 49, inStock: true },
  },
  {
    text: "Gadget Mini is out of stock and costs 25 dollars.",
    expected: { name: "Gadget Mini", price: 25, inStock: false },
  },
  {
    text: "The Mystery Box is in stock, but its price is not listed.",
    expected: { name: "The Mystery Box", price: null, inStock: true },
  },
] as const;

async function main(): Promise<void> {
  logPromptVersion(getPromptVersion("json-zod-retry"), { temperature: 0 });

  const rows: {
    text: string;
    expected: string;
    got: string;
    attempts: number;
    correct: boolean;
  }[] = [];

  for (const target of TARGETS) {
    const { record, attempts } = await extractProduct(target.text);
    const correct =
      record.name === target.expected.name &&
      record.price === target.expected.price &&
      record.inStock === target.expected.inStock;
    rows.push({
      text: target.text,
      expected: JSON.stringify(target.expected),
      got: JSON.stringify(record),
      attempts,
      correct,
    });
    process.stdout.write(
      `${correct ? "OK " : "MISS"} attempts=${attempts} got=${JSON.stringify(record)}\n`,
    );
  }

  const correctCount = rows.filter((r) => r.correct).length;
  const lines = [
    "# D18 — JSON + Zod retry (strict schema, max 2 attempts)",
    "",
    `- Accuracy: **${correctCount}/${rows.length}** valid-and-correct records`,
    "",
    "| Text | Expected | Got | Attempts | Correct |",
    "|------|----------|-----|----------|---------|",
    ...rows.map(
      (r) =>
        `| ${r.text} | \`${r.expected}\` | \`${r.got}\` | ${r.attempts} | ${r.correct ? "yes" : "no"} |`,
    ),
    "",
  ];
  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "json-zod-retry.md"), lines.join("\n"));
  process.stdout.write(`\nWrote results/json-zod-retry.md (${correctCount}/${rows.length} correct)\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});