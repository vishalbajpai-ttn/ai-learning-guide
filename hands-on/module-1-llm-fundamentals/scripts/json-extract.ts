#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { JSON_RECORDS } from "../src/data.js";
import { DAYS_JSON_SCHEMA, parseDaysOutput } from "../src/experiments.js";
import { nativeChat } from "../src/llm/client.js";

/** D14: extract { days } from 10 records with Ollama `format` schema; report rates. */
const SYSTEM =
  "Extract the day count (a window/limit/period in days) from the text. " +
  "If the text has no such day count, use null. Do not invent numbers.";

async function main(): Promise<void> {
  const rows: {
    id: string;
    text: string;
    expected: number | null;
    got: number | null;
    parsed: boolean;
    correct: boolean;
  }[] = [];

  for (const record of JSON_RECORDS) {
    const raw = await nativeChat(
      [
        { role: "system", content: SYSTEM },
        { role: "user", content: record.text },
      ],
      { temperature: 0, numPredict: 64, format: DAYS_JSON_SCHEMA },
    );
    let got: number | null = null;
    let parsed = true;
    try {
      got = parseDaysOutput(raw).days;
    } catch {
      parsed = false;
    }
    const correct = parsed && got === record.expectedDays;
    rows.push({ id: record.id, text: record.text, expected: record.expectedDays, got, parsed, correct });
    process.stdout.write(
      `${record.id} parsed=${parsed} got=${String(got)} expected=${String(record.expectedDays)} correct=${correct}\n`,
    );
  }

  const parsedCount = rows.filter((r) => r.parsed).length;
  const correctCount = rows.filter((r) => r.correct).length;
  const numericRows = rows.filter((r) => r.expected !== null);
  const nullRows = rows.filter((r) => r.expected === null);
  const misses = rows.filter((r) => !r.correct);
  const pct = (n: number, d: number): string =>
    d === 0 ? "—" : `${Math.round((n / d) * 100)}%`;

  const lines = [
    "# D14 — JSON extraction (Ollama `format` schema, temperature 0)",
    "",
    `- Parse-success rate: **${parsedCount}/${rows.length}** (${pct(parsedCount, rows.length)}) — reply satisfied the \`format\` schema shape`,
    `- Value accuracy: **${correctCount}/${rows.length}** (${pct(correctCount, rows.length)}) — extracted value matches expected`,
    `- Numeric-window records: **${numericRows.filter((r) => r.correct).length}/${numericRows.length}** correct`,
    `- Null-trap records: **${nullRows.filter((r) => r.correct).length}/${nullRows.length}** correct (expected \`null\`)`,
    "",
    "## Misses (semantic, not syntax)",
    "",
    ...(misses.length === 0
      ? ["- None — every value matched expected."]
      : misses.map(
          (r) =>
            `- **${r.id}**: expected ${String(r.expected)}, got ${String(r.got)} — "${r.text}"`,
        )),
    "",
    "Parse success = shape valid. Accuracy = value right. Misses are definition-boundary judgments — tighten the system prompt's field definition (e.g. durations/response-times → null) if a miss repeats.",
    "",
    "| ID | Text | Expected days | Got | Parsed | Correct |",
    "|----|------|---------------|-----|--------|---------|",
    ...rows.map(
      (r) =>
        `| ${r.id} | ${r.text} | ${String(r.expected)} | ${String(r.got)} | ${r.parsed ? "yes" : "NO"} | ${r.correct ? "yes" : "no"} |`,
    ),
    "",
  ];

  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "json-extraction.md"), lines.join("\n"));
  process.stdout.write(
    `\nWrote results/json-extraction.md (parse ${parsedCount}/${rows.length}, correct ${correctCount}/${rows.length})\n`,
  );
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});