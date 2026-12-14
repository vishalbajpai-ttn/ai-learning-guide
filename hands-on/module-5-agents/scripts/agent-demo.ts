#!/usr/bin/env node
import { join } from "node:path";
import { resumeAgent, runAgent, type AgentTrace } from "../src/agent/loop.js";
import { createTools } from "../src/agent/tools.js";
import { resultsDir, writeResult } from "./_shared.js";

/**
 * D57-D59 demo: (1) ReAct retrieval question, (2) write tool that pauses for
 * approval, then resumes from the persisted checkpoint.
 */
function traceLines(trace: AgentTrace): string[] {
  const lines: string[] = [];
  for (const step of trace.steps) {
    for (const call of step.toolCalls) {
      lines.push(
        `step ${step.step}: ${call.name}(${JSON.stringify(call.args)}) -> ${call.needsApproval ? "NEEDS APPROVAL" : call.ok ? "ok" : `FAILED: ${call.error ?? ""}`} (${call.durationMs}ms)`,
      );
    }
    if (step.finalAnswer) lines.push(`step ${step.step}: final answer`);
  }
  return lines;
}

async function main(): Promise<void> {
  const registry = createTools();
  const sections: string[] = ["# Agent demo (D57-D59)", ""];

  const q1 = "What is the return window for the monthly plan?";
  const r1 = await runAgent(q1, { registry });
  if (r1.status !== "done") throw new Error("demo 1 unexpectedly paused for approval");
  sections.push(`## 1. Retrieval question`, "", `Q: ${q1}`, "", `A: ${r1.answer}`, "", "```text", ...traceLines(r1.trace), "```", "");
  process.stdout.write(`A: ${r1.answer}\n`);
  for (const line of traceLines(r1.trace)) process.stderr.write(`  ${line}\n`);

  const q2 = "Create a support ticket titled 'Login page crash' with body 'Users cannot sign in since this morning'.";
  const checkpointPath = join(resultsDir, "checkpoint.json");
  const r2 = await runAgent(q2, { registry, checkpointPath });
  if (r2.status !== "needs_approval") throw new Error("demo 2 should pause for approval on createTicket");
  sections.push(
    "## 2. Write tool with human approval",
    "",
    `Q: ${q2}`,
    "",
    `Paused before executing \`${r2.checkpoint.pending.name}\` with args ${JSON.stringify(r2.checkpoint.pending.args)} (checkpoint saved to results/checkpoint.json). Approving programmatically for the demo and resuming...`,
    "",
  );
  process.stderr.write(`paused for approval: ${r2.checkpoint.pending.name} ${JSON.stringify(r2.checkpoint.pending.args)}\n`);

  const r3 = await resumeAgent(r2.checkpoint, true, { registry, checkpointPath });
  if (r3.status !== "done") throw new Error("demo 2 resume unexpectedly paused again");
  sections.push(`A: ${r3.answer}`, "", "```text", ...traceLines(r3.trace), "```", "");
  process.stdout.write(`A: ${r3.answer}\n`);
  for (const line of traceLines(r3.trace)) process.stderr.write(`  ${line}\n`);

  await writeResult("agent-demo.md", sections.join("\n"));
  process.stdout.write("Wrote results/agent-demo.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
