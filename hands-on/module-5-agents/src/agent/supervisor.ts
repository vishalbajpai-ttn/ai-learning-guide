import { chat, type ChatFn } from "../llm/ollama.js";
import { runAgent, type AgentResult } from "./loop.js";
import { classifyIntent, type Intent } from "./router.js";
import type { ToolRegistry } from "./tools.js";

/**
 * D62: supervisor sketch. The router is the supervisor's delegation step:
 * it hands each specialist a bounded tool set instead of giving every agent
 * every tool. See docs/supervisor-design.md for the handoff contract.
 */
export type SupervisedResult = {
  intent: Intent;
  reason: string;
  answer: string;
  toolsUsed: string[];
  result: AgentResult | null;
};

export type SupervisorDeps = {
  registry: ToolRegistry;
  classifyFn?: (question: string) => Promise<{ intent: Intent; reason: string }>;
  chatFn?: ChatFn;
  runAgentFn?: typeof runAgent;
  temperature?: number;
};

const SPECIALIST_TOOLS: Record<Intent, string[] | null> = {
  rag: ["searchDocs", "getChunk"],
  tool: ["listCollections", "createTicket", "getChunk"],
  chat: null,
};

export async function runSupervised(question: string, deps: SupervisorDeps): Promise<SupervisedResult> {
  const classify = deps.classifyFn ?? ((q: string) => classifyIntent(q));
  const verdict = await classify(question);
  const toolNames = SPECIALIST_TOOLS[verdict.intent];

  if (toolNames === null) {
    const chatFn = deps.chatFn ?? chat;
    const answer = await chatFn([{ role: "user", content: question }], {
      temperature: deps.temperature ?? 0.2,
    });
    return { intent: verdict.intent, reason: verdict.reason, answer, toolsUsed: [], result: null };
  }

  const run = deps.runAgentFn ?? runAgent;
  const result = await run(question, {
    registry: deps.registry,
    toolNames,
    temperature: deps.temperature,
  });
  if (result.status === "needs_approval") {
    return {
      intent: verdict.intent,
      reason: verdict.reason,
      answer: `Needs approval to run ${result.checkpoint.pending.name} before it can continue.`,
      toolsUsed: [],
      result,
    };
  }
  const toolsUsed = result.trace.steps.flatMap((s) => s.toolCalls.map((c) => c.name));
  return { intent: verdict.intent, reason: verdict.reason, answer: result.answer, toolsUsed, result };
}
