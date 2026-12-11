import { describe, expect, it } from "vitest";
import { EXPECTED_TOP1, runHelloEmbed } from "../src/hello.js";

const runIntegration = process.env.RUN_MODULE0_INTEGRATION === "1";

describe.runIf(runIntegration)("runHelloEmbed (live Ollama + Chroma)", () => {
  it("embeds, upserts, and returns the refund-window doc as top-1", async () => {
    const { hits } = await runHelloEmbed();
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.id).toBe(EXPECTED_TOP1);
  }, 180_000);
});