#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { distinctCount } from "../src/experiments.js";
import { nativeChat } from "../src/llm/client.js";

/** D09: 3 outputs at T=0 vs T=1 for 2 prompts. Writes results/temp-compare.md. */
const PROMPTS = [
  "Give a one-word answer: should I trust a dog or a cat?",
  "Name a primary color.",
];
const TEMPS = [0, 1];
const RUNS = 3;

type Row = { prompt: string; temperature: number; run: number; output: string };

async function main(): Promise<void> {
  const rows: Row[] = [];
  for (const prompt of PROMPTS) {
    for (const temperature of TEMPS) {
      for (let run = 1; run <= RUNS; run++) {
        const output = (
          await nativeChat([{ role: "user", content: prompt }], {
            temperature,
            numPredict: 32,
          })
        ).trim();
        rows.push({ prompt, temperature, run, output });
        process.stdout.write(`T=${temperature} run${run} [${prompt.slice(0, 32)}…] -> ${output}\n`);
      }
    }
  }

  const lines = [
    "# D09 — temperature comparison (T=0 vs T=1, 3 runs each)",
    "",
    "| Prompt | Temp | Run | Output |",
    "|--------|------|-----|--------|",
    ...rows.map(
      (r) => `| ${r.prompt} | ${r.temperature} | ${r.run} | ${r.output.replaceAll("|", "\\|")} |`,
    ),
    "",
    "## Distinct outputs per (prompt, temp)",
    "",
    "| Prompt | Temp | Distinct / 3 |",
    "|--------|------|--------------|",
    ...PROMPTS.flatMap((prompt) =>
      TEMPS.map((temperature) => {
        const outs = rows
          .filter((r) => r.prompt === prompt && r.temperature === temperature)
          .map((r) => r.output);
        return `| ${prompt} | ${temperature} | ${distinctCount(outs)} |`;
      }),
    ),
    "",
    "Expectation: T=0 mostly repeats one answer; T=1 varies. Note your observation below in notes/module-1.md.",
    "",
  ];

  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "temp-compare.md"), lines.join("\n"));
  process.stdout.write("\nWrote results/temp-compare.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});