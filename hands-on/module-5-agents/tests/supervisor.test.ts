import { describe, expect, it, vi } from "vitest";
import { runSupervised } from "../src/agent/supervisor.js";
import { createTools } from "../src/agent/tools.js";
import type { AgentResult } from "../src/agent/loop.js";

const doneResult: AgentResult = {
  status: "done",
  answer: "agent answer",
  trace: { totalMs: 1, steps: [{ step: 1, toolCalls: [], finalAnswer: true }] },
};

describe("supervisor delegation (D62)", () => {
  it("sends chat straight to the plain chat fn without tools", async () => {
    const runAgentFn = vi.fn(async () => doneResult);
    const chatFn = vi.fn(async () => "Hello! I can help with product questions.");
    const result = await runSupervised("Hello!", {
      registry: createTools(),
      classifyFn: async () => ({ intent: "chat", reason: "greeting" }),
      chatFn,
      runAgentFn,
    });
    expect(result.intent).toBe("chat");
    expect(result.toolsUsed).toEqual([]);
    expect(result.answer).toContain("Hello");
    expect(runAgentFn).not.toHaveBeenCalled();
    expect(chatFn).toHaveBeenCalledTimes(1);
  });

  it("delegates rag questions with only document tools", async () => {
    const runAgentFn = vi.fn(async (_q: string, _opts: unknown) => doneResult);
    const result = await runSupervised("What is the refund window?", {
      registry: createTools(),
      classifyFn: async () => ({ intent: "rag", reason: "docs question" }),
      runAgentFn,
    });
    expect(runAgentFn).toHaveBeenCalledTimes(1);
    const opts = (runAgentFn.mock.calls[0]![1] ?? {}) as { toolNames?: string[] };
    expect(opts.toolNames).toEqual(["searchDocs", "getChunk"]);
    expect(result.result).not.toBeNull();
  });

  it("delegates tool questions with action tools only", async () => {
    const runAgentFn = vi.fn(async (_q: string, _opts: unknown) => doneResult);
    await runSupervised("Create a ticket", {
      registry: createTools(),
      classifyFn: async () => ({ intent: "tool", reason: "write action" }),
      runAgentFn,
    });
    const opts = (runAgentFn.mock.calls[0]![1] ?? {}) as { toolNames?: string[] };
    expect(opts.toolNames).toEqual(["listCollections", "createTicket", "getChunk"]);
    expect(opts.toolNames).not.toContain("searchDocs");
  });
});
