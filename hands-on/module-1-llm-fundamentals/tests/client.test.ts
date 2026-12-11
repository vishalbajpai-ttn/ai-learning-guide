import { afterEach, describe, expect, it, vi } from "vitest";
import { env } from "../src/config/env.js";
import { completeViaOpenAiCompat, nativeChat } from "../src/llm/client.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("completeViaOpenAiCompat", () => {
  it("posts to /v1/chat/completions and returns the content", async () => {
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      expect(url).toContain("/v1/chat/completions");
      const body = JSON.parse(String(init?.body)) as { model: string };
      expect(body.model).toBeTruthy();
      return {
        ok: true,
        json: async () => ({ choices: [{ message: { content: "ok" } }] }),
      } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const text = await completeViaOpenAiCompat([{ role: "user", content: "hi" }]);
    expect(text).toBe("ok");
  });
});

describe("nativeChat", () => {
  it("maps options to Ollama native names", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        options: Record<string, number>;
      };
      expect(body.options).toEqual({ temperature: 0, top_p: 0.9, num_ctx: 2048 });
      return {
        ok: true,
        json: async () => ({ message: { content: "30" } }),
      } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    const text = await nativeChat([{ role: "user", content: "hi" }], {
      temperature: 0,
      topP: 0.9,
      numCtx: 2048,
    });
    expect(text).toBe("30");
  });

  it("defaults temperature to LLM_TEMPERATURE from env when omitted", async () => {
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        options: Record<string, number>;
      };
      expect(body.options.temperature).toBe(env.LLM_TEMPERATURE);
      return {
        ok: true,
        json: async () => ({ message: { content: "ok" } }),
      } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);

    await nativeChat([{ role: "user", content: "hi" }]);
  });
});