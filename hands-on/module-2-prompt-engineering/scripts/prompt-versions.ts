#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../src/config/env.js";
import {
  getPromptVersion,
  logPromptVersion,
  PROMPT_VERSIONS,
} from "../src/prompts/versions.js";

/** D20 demo: registry table + one example hash-log line (stderr). */
async function main(): Promise<void> {
  for (const entry of PROMPT_VERSIONS) {
    process.stdout.write(
      `${entry.id} v${entry.version} sha256=${entry.sha256.slice(0, 12)}…\n`,
    );
  }

  // Example: the log line every scripted prompt call emits next to its result.
  logPromptVersion(getPromptVersion("rubric-grader"), { temperature: 0 });

  const lines = [
    "# D20 — prompt versions (id + version + sha256 of exact template)",
    "",
    `Model: \`${env.CHAT_MODEL}\` · default temperature: ${env.LLM_TEMPERATURE}`,
    "",
    "| Prompt id | Version | SHA-256 (full) |",
    "|-----------|---------|----------------|",
    ...PROMPT_VERSIONS.map((p) => `| ${p.id} | ${p.version} | \`${p.sha256}\` |`),
    "",
    "Any edit to a template changes its hash even if the version number is not bumped — log the hash with model + temperature on every call to make runs reproducible.",
    "",
  ];
  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "prompt-versions.md"), lines.join("\n"));
  process.stdout.write("\nWrote results/prompt-versions.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});