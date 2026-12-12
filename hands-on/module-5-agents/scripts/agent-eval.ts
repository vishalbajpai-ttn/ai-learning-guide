#!/usr/bin/env node
import { join } from "node:path";
import { z } from "zod";
import { resumeAgent, runAgent, type AgentResult } from "../src/agent/loop.js";
import { createTools } from "../src/agent/tools.js";
import { csvEscape, loadJsonl, writeResult } from "./_shared.js";

/**
 * D60: trajectory eval. Each case grades the path (tools called ok, steps,
 * refusal/no-tool behaviour), not only the final sentence. Write tools are
 * auto-approved by the harness so cases can run unattended (documented
 * deviation: production keeps a human in the loop).
 */
const CaseSchema = z.object({
  id: z.string().min(1),
  question: z.string().min(1),
  expectTools: z.array(z.string()).optional(),
  expectNoTools: z.boolean().optional(),
  expectRefused: z.boolean().optional(),
  expectContains: z.string().optional(),
});
type AgentCase = z.infer<typeof CaseSchema>;

const REFUSAL_TEXT = /don'?t know|not in the provided documents|not in the documents|not in the corpus/i;

async function runCase(c: AgentCase, registry: ReturnType<typeof createTools>): Promise<AgentResult> {
  let result = await runAgent(c.question, { registry });
  let resumes = 0;
  while (result.status === "needs_approval" && resumes < 3) {
    result = await resumeAgent(result.checkpoint, true, { registry });
    resumes++;
  }
  return result;
}

async function main(): Promise<void> {
  const cases = (await loadJsonl<unknown>(join(process.cwd(), "eval", "agent-cases.jsonl"))).map((raw) =>
    CaseSchema.parse(raw),
  );
  const registry = createTools();
  const rows: {
    id: string;
    pass: boolean;
    tools: string[];
    steps: number;
    totalMs: number;
    answer: string;
    note: string;
  }[] = [];

  for (const c of cases) {
    try {
      const result = await runCase(c, registry);
      if (result.status !== "done") throw new Error(`ended in ${result.status}`);
      const okTools = result.trace.steps.flatMap((s) => s.toolCalls.filter((t) => t.ok).map((t) => t.name));
      const problems: string[] = [];
      if (c.expectNoTools && okTools.length > 0) problems.push(`expected no tools, got ${okTools.join(",")}`);
      for (const required of c.expectTools ?? []) {
        if (!okTools.includes(required)) problems.push(`missing tool ${required}`);
      }
      if (c.expectRefused && !REFUSAL_TEXT.test(result.answer)) problems.push("expected a refusal");
      if (!c.expectRefused && REFUSAL_TEXT.test(result.answer)) problems.push("unexpected refusal");
      if (c.expectContains && !result.answer.toLowerCase().includes(c.expectContains.toLowerCase())) {
        problems.push(`answer missing "${c.expectContains}"`);
      }
      rows.push({
        id: c.id,
        pass: problems.length === 0,
        tools: okTools,
        steps: result.trace.steps.length,
        totalMs: result.trace.totalMs,
        answer: result.answer.replace(/\s+/g, " ").slice(0, 160),
        note: problems.join("; "),
      });
    } catch (error) {
      rows.push({
        id: c.id,
        pass: false,
        tools: [],
        steps: 0,
        totalMs: 0,
        answer: "",
        note: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      });
    }
    const row = rows[rows.length - 1]!;
    process.stdout.write(`${row.pass ? "PASS" : "FAIL"} ${row.id} tools=[${row.tools.join(",")}] steps=${row.steps}${row.note ? ` (${row.note})` : ""}\n`);
  }

  const passed = rows.filter((r) => r.pass).length;
  const csv = [
    "id,pass,tools,steps,total_ms,note,answer",
    ...rows.map((r) =>
      [r.id, r.pass ? 1 : 0, r.tools.join(";"), r.steps, r.totalMs, csvEscape(r.note), csvEscape(r.answer)].join(","),
    ),
  ].join("\n");
  await writeResult("agent-eval.csv", csv + "\n");

  const lines = [
    "# D60 — agent trajectory eval (10 cases)",
    "",
    `- Pass: **${passed}/${rows.length}**`,
    "",
    "| Case | Pass | Tools (ok) | Steps | Note |",
    "|------|------|------------|-------|------|",
    ...rows.map((r) => `| ${r.id} | ${r.pass ? "yes" : "NO"} | ${r.tools.join(", ") || "-"} | ${r.steps} | ${r.note.replaceAll("|", "\\|")} |`),
    "",
    "Write tools were auto-approved by the harness in this eval (production keeps a human in the loop).",
    "",
  ];
  await writeResult("agent-eval.md", lines.join("\n"));
  process.stdout.write(`Wrote results/agent-eval.csv + agent-eval.md (${passed}/${rows.length} pass)\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
