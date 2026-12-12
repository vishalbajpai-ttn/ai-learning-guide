import { describe, expect, it } from "vitest";
import { runAgent } from "../src/agent/loop.js";
import { classifyIntent } from "../src/agent/router.js";
import { createTools } from "../src/agent/tools.js";

/**
 * Live integration (D57-D61): needs Ollama with llama3.2 (native tool
 * calling) and the Module 4 corpus ingested into corpus_v1 in Chroma.
 * Run: npm run test:integration
 */
const runIntegration = process.env.RUN_MODULE5_INTEGRATION === "1";

describe.runIf(runIntegration)("agent end-to-end (live Ollama tools + Chroma)", () => {
  it("answers a document question by calling searchDocs", async () => {
    const result = await runAgent("What is the return window for the monthly plan?", {
      registry: createTools(),
    });
    expect(result.status).toBe("done");
    if (result.status !== "done") return;
    expect(result.answer.toLowerCase()).toContain("30 days");
    const tools = result.trace.steps.flatMap((s) => s.toolCalls);
    expect(tools.some((t) => t.name === "searchDocs" && t.ok)).toBe(true);
  }, 300_000);

  it("routes a document question to rag and a greeting to chat", async () => {
    expect((await classifyIntent("What does error PAY-402 mean?")).intent).toBe("rag");
    expect((await classifyIntent("Hello, who are you?")).intent).toBe("chat");
  }, 300_000);
});
