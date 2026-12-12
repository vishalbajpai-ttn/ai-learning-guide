import { simulateReadableStream } from "ai";
import { MockLanguageModelV3 } from "ai/test";
import { describe, expect, it } from "vitest";
import {
  mergeAbortSignals,
  requestAbortSignal,
  streamChat,
} from "../src/llm/client.js";
import { TimeoutError } from "../src/llm/errors.js";

describe("mergeAbortSignals (D22)", () => {
  it("aborts when any source signal aborts", () => {
    const a = new AbortController();
    const b = new AbortController();
    const merged = mergeAbortSignals(a.signal, b.signal);

    expect(merged.aborted).toBe(false);
    b.abort();
    expect(merged.aborted).toBe(true);
  });

  it("is already aborted when a source signal is already aborted", () => {
    const a = new AbortController();
    a.abort();
    const merged = mergeAbortSignals(a.signal, new AbortController().signal);

    expect(merged.aborted).toBe(true);
  });
});

describe("requestAbortSignal (D22)", () => {
  it("propagates an already-aborted user signal", () => {
    const user = new AbortController();
    user.abort();

    expect(requestAbortSignal(user.signal).aborted).toBe(true);
  });

  it("returns a live signal for a live user signal", () => {
    const user = new AbortController();

    expect(requestAbortSignal(user.signal).aborted).toBe(false);
  });
});

/** Mock streaming model: 4 delayed text deltas, then finish. */
function delayedTokenModel(): MockLanguageModelV3 {
  return new MockLanguageModelV3({
    doStream: async () => ({
      stream: simulateReadableStream({
        initialDelayInMs: 1,
        chunkDelayInMs: 25,
        chunks: [
          { type: "text-start", id: "text-1" },
          { type: "text-delta", id: "text-1", delta: "one" },
          { type: "text-delta", id: "text-1", delta: "two" },
          { type: "text-delta", id: "text-1", delta: "three" },
          { type: "text-end", id: "text-1" },
          {
            type: "finish",
            finishReason: { unified: "stop" as const, raw: undefined },
            usage: {
              inputTokens: { total: 5, noCache: 5, cacheRead: 0, cacheWrite: 0 },
              outputTokens: { total: 3, text: 3, reasoning: 0 },
            },
          },
        ],
      }),
    }),
  });
}

describe("streamChat abort (D22)", () => {
  it("streams all tokens when not aborted", async () => {
    const tokens: string[] = [];

    await streamChat({
      messages: [{ role: "user", content: "hi" }],
      model: delayedTokenModel(),
      onToken: (token) => tokens.push(token),
    });

    expect(tokens).toEqual(["one", "two", "three"]);
  });

  it("delivers no further tokens after abort", async () => {
    const controller = new AbortController();
    const tokens: string[] = [];

    const run = streamChat({
      messages: [{ role: "user", content: "hi" }],
      model: delayedTokenModel(),
      abortSignal: controller.signal,
      onToken: (token) => {
        tokens.push(token);
        controller.abort();
      },
    });

    await expect(run).rejects.toBeInstanceOf(TimeoutError);
    expect(tokens).toEqual(["one"]);
  });
});
