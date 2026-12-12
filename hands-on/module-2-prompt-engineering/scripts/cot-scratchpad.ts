#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { answerWithScratchpad, COT_QUESTION } from "../src/prompts/cotScratchpad.js";
import { getPromptVersion, logPromptVersion } from "../src/prompts/versions.js";

/** D17 demo: stdout shows ONLY the answer; the scratchpad goes to the log file. */
async function main(): Promise<void> {
  logPromptVersion(getPromptVersion("cot-scratchpad"), { temperature: 0 });

  const { scratchpad, answer } = await answerWithScratchpad();

  process.stdout.write(`${answer}\n`);

  const lines = [
    "# D17 — CoT with hidden scratchpad",
    "",
    `**Question:** ${COT_QUESTION}`,
    "",
    "## User-visible answer",
    "",
    answer,
    "",
    "## Logs only (scratchpad — never shown to the user)",
    "",
    scratchpad,
    "",
  ];
  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "cot-scratchpad.md"), lines.join("\n"));
  process.stderr.write("(scratchpad written to results/cot-scratchpad.md, logs section only)\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});