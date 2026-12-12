#!/usr/bin/env node
import { runSupervised } from "../src/agent/supervisor.js";
import { createTools } from "../src/agent/tools.js";
import { writeResult } from "./_shared.js";

/** D62 demo: one question per intent through router -> specialist. */
const QUESTIONS = [
  "How much does the annual plan cost, and what is the cancellation window?",
  "Which vector collections exist right now?",
  "Hi! What can you help me with today?",
] as const;

async function main(): Promise<void> {
  const registry = createTools();
  const sections: string[] = ["# Supervisor demo (D62)", ""];
  for (const question of QUESTIONS) {
    const result = await runSupervised(question, { registry });
    sections.push(
      `## intent=${result.intent}`,
      "",
      `Q: ${question}`,
      "",
      `Router reason: ${result.reason}`,
      "",
      `Tools used: ${result.toolsUsed.join(", ") || "(none)"}`,
      "",
      `A: ${result.answer}`,
      "",
    );
    process.stdout.write(`intent=${result.intent} tools=[${result.toolsUsed.join(",")}] :: ${result.answer.slice(0, 140)}\n`);
  }
  await writeResult("supervisor-demo.md", sections.join("\n"));
  process.stdout.write("Wrote results/supervisor-demo.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
