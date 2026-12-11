#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { nativeChat, type NativeOptions } from "../src/llm/client.js";

/** D12: sweep top_p and top_k at fixed temperature=0.8. Writes results/sampling-sweep.md. */
const PROMPTS = [
  "Name a fruit.",
  "Write a one-sentence story about a robot.",
];

const SETTINGS: { label: string; options: NativeOptions }[] = [
  { label: "top_p=0.2", options: { topP: 0.2, topK: 40 } },
  { label: "top_p=0.9", options: { topP: 0.9, topK: 40 } },
  { label: "top_p=1.0", options: { topP: 1.0, topK: 40 } },
  { label: "top_k=1", options: { topP: 0.95, topK: 1 } },
  { label: "top_k=5", options: { topP: 0.95, topK: 5 } },
  { label: "top_k=40", options: { topP: 0.95, topK: 40 } },
];

async function main(): Promise<void> {
  const rows: { prompt: string; setting: string; output: string }[] = [];
  for (const prompt of PROMPTS) {
    for (const { label, options } of SETTINGS) {
      const output = (
        await nativeChat([{ role: "user", content: prompt }], {
          temperature: 0.8,
          numPredict: 40,
          ...options,
        })
      ).trim().replaceAll("\n", " ");
      rows.push({ prompt, setting: label, output });
      process.stdout.write(`[${label}] ${prompt.slice(0, 28)}… -> ${output.slice(0, 80)}\n`);
    }
  }

  const lines = [
    "# D12 — top-p / top-k sweep (temperature fixed at 0.8)",
    "",
    "Re-run this script and diff the outputs: high temperature lets settings show their effect.",
    "Fill the last column yourself (1 = incoherent/off-topic, 5 = clean) — that is the coherence half of the log.",
    "",
    "| Prompt | Setting | Output | Coherence (rate 1–5) |",
    "|--------|---------|--------|----------------------|",
    ...rows.map(
      (r) =>
        `| ${r.prompt} | ${r.setting} | ${r.output.replaceAll("|", "\\|")} | |`,
    ),
    "",
    "Reading it: top_k=1 collapses choice to the single likeliest token (like T=0 for that step);",
    "large top_p/top_k at T=0.8 admits rarer tokens — more variety, more chance of drift.",
    "",
  ];

  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "sampling-sweep.md"), lines.join("\n"));
  process.stdout.write("\nWrote results/sampling-sweep.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});