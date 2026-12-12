import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAskServer } from "../src/api/server.js";
import type { AskResult } from "../src/types.js";

const fakeAsk = async (question: string): Promise<AskResult> => ({
  answer: `Answer to: ${question} [chunk-1]`,
  sources: [{ id: "chunk-1", snippet: "snippet", metadata: { title: "Handbook" } }],
  model: "llama3.2",
  latencyMs: 42,
  refused: false,
  unknownCitations: [],
});

describe("POST /ask server (D13)", () => {
  let baseUrl = "";
  const server = createAskServer(fakeAsk);

  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const port = (server.address() as AddressInfo).port;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("answers POST /ask in Appendix-C shape", async () => {
    const res = await fetch(`${baseUrl}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "What is the refund window?" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.answer).toContain("Answer to: What is the refund window?");
    expect(body.sources[0].id).toBe("chunk-1");
    expect(body.model).toBe("llama3.2");
    expect(typeof body.latencyMs).toBe("number");
  });

  it("rejects invalid bodies with 400", async () => {
    const res = await fetch(`${baseUrl}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "" }),
    });
    expect(res.status).toBe(400);
  });

  it("rejects oversized bodies with 413", async () => {
    const res = await fetch(`${baseUrl}/ask`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: "x".repeat(1_100_000) }),
    });
    expect(res.status).toBe(413);
  });

  it("serves /health", async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});
