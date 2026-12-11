#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  buildContextFill,
  detectsFact,
  VAULT_CODE,
  type FactPosition,
} from "../src/experiments.js";
import { nativeChat } from "../src/llm/client.js";

/** D11: hidden fact at start/middle/end, ~3,000-token prompt, num_ctx 2048 vs 8192. */
const POSITIONS: FactPosition[] = ["start", "middle", "end"];
const NUM_CTXS = [2048, 8192];
const QUESTION = "What is the vault code mentioned in the passage? Answer with only the code.";

async function main(): Promise<void> {
  const rows: { position: string; numCtx: number; chars: number; answer: string; recalled: boolean }[] =
    [];

  for (const numCtx of NUM_CTXS) {
    for (const position of POSITIONS) {
      const context = buildContextFill(position);
      const answer = (
        await nativeChat(
          [{ role: "user", content: `${context}\n\n${QUESTION}` }],
          { temperature: 0, numPredict: 16, numCtx },
        )
      ).trim();
      const recalled = detectsFact(answer);
      rows.push({ position, numCtx, chars: context.length, answer, recalled });
      process.stdout.write(
        `num_ctx=${numCtx} pos=${position} recalled=${recalled} answer=${answer.slice(0, 60)}\n`,
      );
    }
  }

  const lines = [
    "# D11 — context-fill recall experiment",
    "",
    `Fact planted: vault code ${VAULT_CODE}. Prompt ≈14,000 chars (~3,000 tokens) — overflows num_ctx=2048, fits 8192.`,
    "",
    "| num_ctx | Fact position | Prompt chars | Answer | Recalled? |",
    "|---------|---------------|--------------|--------|-----------|",
    ...rows.map(
      (r) =>
        `| ${r.numCtx} | ${r.position} | ${r.chars} | ${r.answer.replaceAll("|", "\\|")} | ${r.recalled ? "yes" : "NO"} |`,
    ),
    "",
    "Record what surprised you in notes/module-1.md (middle facts are usually weakest).",
    "",
  ];

  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "context-fill.md"), lines.join("\n"));
  process.stdout.write("\nWrote results/context-fill.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});