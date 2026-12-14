import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { resumeAgent, runAgent, trimContext } from "../src/agent/loop.js";
import { loadCheckpoint } from "../src/agent/checkpoint.js";
import { AgentTimeoutError, MaxStepsError } from "../src/agent/errors.js";
import { createTools, ToolRegistry } from "../src/agent/tools.js";
import type { ChatMessage, ChatResponse, ChatWithToolsFn } from "../src/llm/ollama.js";
import type { StoredChunk } from "../src/ingest/chroma.js";

const chunk: StoredChunk = {
  id: "handbook.md:refunds:0",
  document: "Customers may return items within 30 days.",
  metadata: { title: "Handbook", section: "Refunds" },
  distance: 0.2,
};

/** Scripted chatFn: returns queued responses, captures every message list. */
function scriptedChat(responses: ChatResponse[]) {
  const calls: ChatMessage[][] = [];
  let i = 0;
  const fn: ChatWithToolsFn = async (messages) => {
    calls.push(messages.map((m) => ({ ...m })));
    const response = responses[Math.min(i, responses.length - 1)]!;
    i++;
    return response;
  };
  return { fn, calls: calls as ChatMessage[][] };
}

const toolCall = (name: string, args: Record<string, unknown>): ChatResponse => ({
  content: "",
  toolCalls: [{ name, args }],
});
const final = (content: string): ChatResponse => ({ content, toolCalls: [] });

describe("ReAct loop (D57)", () => {
  it("executes a tool call, feeds the observation back, then finishes", async () => {
    const searchFn = vi.fn(async () => [chunk]);
    const { fn, calls } = scriptedChat([
      toolCall("searchDocs", { query: "refund window" }),
      final("The window is 30 days. [handbook.md:refunds:0]"),
    ]);
    const result = await runAgent("Refund window?", { registry: createTools({ searchFn }), chatFn: fn });
    expect(result.status).toBe("done");
    if (result.status !== "done") return;
    expect(result.answer).toContain("30 days");
    expect(searchFn).toHaveBeenCalledTimes(1);
    expect(calls[1]!.some((m) => m.role === "tool" && m.content.includes("handbook.md:refunds:0"))).toBe(true);
    expect(result.trace.steps).toHaveLength(2);
    expect(result.trace.steps[0]!.toolCalls[0]).toMatchObject({ name: "searchDocs", ok: true });
  });

  it("returns tool errors as observations instead of crashing", async () => {
    const searchFn = vi.fn(async () => {
      throw new Error("chroma down");
    });
    const { fn, calls } = scriptedChat([
      toolCall("searchDocs", { query: "refund window" }),
      final("I could not search right now."),
    ]);
    const result = await runAgent("Refund window?", { registry: createTools({ searchFn }), chatFn: fn });
    expect(result.status).toBe("done");
    expect(calls[1]!.some((m) => m.role === "tool" && m.content.includes("chroma down"))).toBe(true);
    if (result.status === "done") {
      expect(result.trace.steps[0]!.toolCalls[0]).toMatchObject({ name: "searchDocs", ok: false });
    }
  });

  it("validates arguments before executing and reports the error to the model", async () => {
    const searchFn = vi.fn(async () => [chunk]);
    const { fn, calls } = scriptedChat([
      toolCall("searchDocs", { query: "" }),
      final("Fixed answer."),
    ]);
    const result = await runAgent("Refund window?", { registry: createTools({ searchFn }), chatFn: fn });
    expect(result.status).toBe("done");
    expect(searchFn).not.toHaveBeenCalled();
    expect(calls[1]!.some((m) => m.role === "tool" && m.content.includes("Invalid arguments"))).toBe(true);
  });

  it("reports unknown tools as observations", async () => {
    const { fn, calls } = scriptedChat([toolCall("nopeTool", {}), final("Sorry, no such tool.")]);
    const result = await runAgent("hi", { registry: createTools(), chatFn: fn });
    expect(result.status).toBe("done");
    expect(calls[1]!.some((m) => m.content.includes("unknown tool"))).toBe(true);
  });
});

describe("loop guards (D58)", () => {
  it("stops cleanly at max steps when the model keeps calling tools", async () => {
    const searchFn = vi.fn(async () => [chunk]);
    const { fn } = scriptedChat([toolCall("searchDocs", { query: "loop" })]);
    await expect(
      runAgent("loop forever", { registry: createTools({ searchFn }), chatFn: fn, maxSteps: 3 }),
    ).rejects.toBeInstanceOf(MaxStepsError);
    expect(searchFn).toHaveBeenCalledTimes(3);
  });

  it("enforces the wall-clock deadline during a hanging model call", async () => {
    const hanging: ChatWithToolsFn = async (_messages, _tools, options) =>
      new Promise<ChatResponse>((_resolve, reject) => {
        options?.signal?.addEventListener("abort", () =>
          reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
        );
      });
    await expect(
      runAgent("slow?", { registry: createTools(), chatFn: hanging, timeoutMs: 50 }),
    ).rejects.toBeInstanceOf(AgentTimeoutError);
  });
});

describe("human-in-the-loop pause/resume (D58)", () => {
  it("pauses before a write tool, persists a checkpoint, and resumes exactly once", async () => {
    const appendTicketFn = vi.fn(async () => "results/tickets.jsonl");
    const registry = createTools({ appendTicketFn });
    const dir = await mkdtemp(join(tmpdir(), "agent-cp-"));
    const checkpointPath = join(dir, "checkpoint.json");
    const { fn, calls } = scriptedChat([
      toolCall("createTicket", { title: "Login crash", body: "Cannot sign in" }),
      final("Ticket created: Login crash"),
    ]);

    const paused = await runAgent("Create a ticket for the login crash", { registry, chatFn: fn, checkpointPath });
    expect(paused.status).toBe("needs_approval");
    expect(appendTicketFn).not.toHaveBeenCalled();
    if (paused.status !== "needs_approval") return;

    const saved = await loadCheckpoint(checkpointPath);
    expect(saved.pending).toEqual({ name: "createTicket", args: { title: "Login crash", body: "Cannot sign in" } });

    const resumed = await resumeAgent(saved, true, { registry, chatFn: fn });
    expect(resumed.status).toBe("done");
    expect(appendTicketFn).toHaveBeenCalledTimes(1);
    // Deterministic confirmation: exact tool-rendered text, no second model call.
    if (resumed.status === "done") {
      expect(resumed.answer).toBe('Ticket created and saved to results/tickets.jsonl: "Login crash"');
    }
    expect(calls).toHaveLength(1);
  });

  it("reports a rejected write to the model without executing it", async () => {
    const appendTicketFn = vi.fn(async () => "results/tickets.jsonl");
    const registry = createTools({ appendTicketFn });
    const { fn, calls } = scriptedChat([
      toolCall("createTicket", { title: "X", body: "Y" }),
      final("I cannot create that ticket without approval."),
    ]);
    const paused = await runAgent("Create ticket X", { registry, chatFn: fn });
    if (paused.status !== "needs_approval") throw new Error("expected pause");
    const resumed = await resumeAgent(paused.checkpoint, false, { registry, chatFn: fn });
    expect(resumed.status).toBe("done");
    expect(appendTicketFn).not.toHaveBeenCalled();
    expect(calls[1]!.some((m) => m.role === "tool" && m.content.includes("rejected"))).toBe(true);
  });
});

describe("deterministic confirmations for write tools", () => {
  it("short-circuits with confirm() text instead of a model paraphrase", async () => {
    const registry = new ToolRegistry().register({
      name: "saveNote",
      description: "Save a note (write).",
      schema: z.object({ text: z.string().min(1) }),
      execute: async () => "note-42",
      confirm: (args, result) => `Saved as ${result}: "${(args as { text: string }).text}"`,
    });
    const { fn, calls } = scriptedChat([
      toolCall("saveNote", { text: "hello" }),
      final("Saved your note as note-999 at https://example.com/notes/999"),
    ]);
    const result = await runAgent("Save a note saying hello", { registry, chatFn: fn });
    expect(result.status).toBe("done");
    if (result.status !== "done") return;
    expect(result.answer).toBe('Saved as note-42: "hello"');
    expect(calls).toHaveLength(1); // second scripted response never consumed
    expect(result.trace.steps[0]!.finalAnswer).toBe(true);
  });
});

describe("trimContext (loop context hygiene)", () => {
  it("truncates older tool results but keeps system, user, and recent tool results", () => {
    const toolMsg = (word: string): ChatMessage => ({ role: "tool", content: word.repeat(500), tool_name: "searchDocs" });
    const asst: ChatMessage = { role: "assistant", content: "", tool_calls: [{ function: { name: "searchDocs", arguments: {} } }] };
    const messages: ChatMessage[] = [
      { role: "system", content: "rules" },
      { role: "user", content: "question" },
      toolMsg("old "),
      asst,
      toolMsg("mid "),
      asst,
      toolMsg("new "),
      asst,
      toolMsg("recent "),
    ];
    const trimmed = trimContext(messages, 200);
    expect(trimmed[0]!.content).toBe("rules");
    expect(trimmed[2]!.content).toContain("[trimmed]"); // oldest tool result trimmed
    expect(trimmed[4]!.content).toContain("[trimmed]"); // second-oldest trimmed
    expect(trimmed[6]!.content).not.toContain("[trimmed]"); // last two stay full
    expect(trimmed[8]!.content).not.toContain("[trimmed]");
  });

  it("is a no-op under budget", () => {
    const messages: ChatMessage[] = [{ role: "user", content: "hi" }];
    expect(trimContext(messages, 6000)).toBe(messages);
  });
});
