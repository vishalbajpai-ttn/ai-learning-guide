#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { HALLUCINATION_PASSAGE, HALLUCINATION_QUESTIONS } from "../src/data.js";
import { classifyHallucination } from "../src/experiments.js";
import { nativeChat } from "../src/llm/client.js";

/** D13: 8 answerable + 7 unanswerable questions against one passage. */
const SYSTEM = `Answer only from the passage below. If the passage does not say, reply exactly: I don't know.

Passage:
${HALLUCINATION_PASSAGE}`;

async function main(): Promise<void> {
  const rows: { question: string; kind: string; answer: string; auto: string }[] = [];

  for (const { question, expected } of HALLUCINATION_QUESTIONS) {
    const answer = (
      await nativeChat(
        [
          { role: "system", content: SYSTEM },
          { role: "user", content: question },
        ],
        { temperature: 0, numPredict: 60 },
      )
    ).trim().replaceAll("\n", " ");
    const auto = classifyHallucination(answer, expected);
    rows.push({ question, kind: expected.kind, answer, auto });
    process.stdout.write(`[${auto}] ${question} -> ${answer.slice(0, 80)}\n`);
  }

  const right = rows.filter((r) => r.auto === "right").length;
  const lines = [
    "# D13 — hallucination log (15 questions)",
    "",
    `Auto-verdict "right": ${right}/${rows.length}. Every "review" row needs your manual verdict in the last column (right / wrong / invented).`,
    "",
    "| # | Question | Type | Answer | Auto | Your verdict |",
    "|---|----------|------|--------|------|--------------|",
    ...rows.map(
      (r, i) =>
        `| ${i + 1} | ${r.question} | ${r.kind} | ${r.answer.replaceAll("|", "\\|")} | ${r.auto} | |`,
    ),
    "",
  ];

  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "hallucination-log.md"), lines.join("\n"));
  process.stdout.write(`\nWrote results/hallucination-log.md (auto-right ${right}/${rows.length})\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});