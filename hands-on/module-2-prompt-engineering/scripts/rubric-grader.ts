#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gradeSample, RUBRIC_SAMPLES } from "../src/prompts/rubricGrader.js";
import { getPromptVersion, logPromptVersion } from "../src/prompts/versions.js";

/** D19 demo: role + rubric grader over 5 sample answers (reused later as LLM-as-judge). */
async function main(): Promise<void> {
  logPromptVersion(getPromptVersion("rubric-grader"), { temperature: 0 });

  const rows: {
    id: string;
    answer: string;
    expected: number;
    got: number;
    reason: string;
    agree: boolean;
  }[] = [];

  for (const sample of RUBRIC_SAMPLES) {
    const verdict = await gradeSample(sample);
    const agree = verdict.score === sample.expectedScore;
    rows.push({
      id: sample.id,
      answer: sample.answer,
      expected: sample.expectedScore,
      got: verdict.score,
      reason: verdict.reason,
      agree,
    });
    process.stdout.write(
      `${agree ? "AGREE" : "DIFF "} ${sample.id}: expected=${sample.expectedScore} got=${verdict.score} (${verdict.reason})\n`,
    );
  }

  const agreeCount = rows.filter((r) => r.agree).length;
  const lines = [
    "# D19 — rubric grader (score 1 iff correct days AND cited chunk id exists)",
    "",
    `- Agreement with expected labels: **${agreeCount}/${rows.length}**`,
    "",
    "| Sample | Answer | Expected | Got | Reason | Agree |",
    "|--------|--------|----------|-----|--------|-------|",
    ...rows.map(
      (r) =>
        `| ${r.id} | ${r.answer.replaceAll("|", "\\|")} | ${r.expected} | ${r.got} | ${r.reason.replaceAll("|", "\\|")} | ${r.agree ? "yes" : "NO"} |`,
    ),
    "",
  ];
  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "rubric-grader.md"), lines.join("\n"));
  process.stdout.write(`\nWrote results/rubric-grader.md (${agreeCount}/${rows.length} agree)\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});