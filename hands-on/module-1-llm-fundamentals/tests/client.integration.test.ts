import { describe, expect, it } from "vitest";
import { JSON_RECORDS } from "../src/data.js";
import { DAYS_JSON_SCHEMA, parseDaysOutput } from "../src/experiments.js";
import { completeViaOpenAiCompat, nativeChat } from "../src/llm/client.js";

const runIntegration = process.env.RUN_MODULE1_INTEGRATION === "1";

describe.runIf(runIntegration)("Module 1 client (live Ollama)", () => {
  it("D08: /v1 completion returns text", async () => {
    const text = await completeViaOpenAiCompat([
      { role: "user", content: "Reply with exactly: ok" },
    ]);
    expect(text.toLowerCase()).toContain("ok");
  }, 180_000);

  it("D14: format-schema extraction parses for the first record", async () => {
    const record = JSON_RECORDS[0]!;
    const raw = await nativeChat(
      [{ role: "user", content: record.text }],
      { temperature: 0, numPredict: 64, format: DAYS_JSON_SCHEMA },
    );
    expect(parseDaysOutput(raw).days).toBe(record.expectedDays);
  }, 180_000);
});