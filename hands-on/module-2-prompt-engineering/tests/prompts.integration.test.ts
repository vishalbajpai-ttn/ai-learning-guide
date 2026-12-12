import { describe, expect, it } from "vitest";
import { answerWithScratchpad } from "../src/prompts/cotScratchpad.js";
import { extractDaysFewShot } from "../src/prompts/fewShotExtractor.js";
import { extractProduct } from "../src/prompts/jsonZodRetry.js";
import { gradeSample, RUBRIC_SAMPLES } from "../src/prompts/rubricGrader.js";

const runIntegration = process.env.RUN_MODULE2_INTEGRATION === "1";

describe.runIf(runIntegration)("Module 2 prompts (live Ollama)", () => {
  it("D16: few-shot extractor reads a new window", async () => {
    const { days } = await extractDaysFewShot(
      "The warranty covers defects for 45 days after delivery.",
    );
    expect(days).toBe(45);
  }, 180_000);

  it("D17: scratchpad answer contains the computed remainder", async () => {
    const { answer, scratchpad } = await answerWithScratchpad();
    expect(answer).toContain("20");
    expect(scratchpad.length).toBeGreaterThan(0);
  }, 180_000);

  it("D18: JSON+Zod retry path extracts a product record", async () => {
    const { record } = await extractProduct(
      "Widget Pro costs 49 dollars and is in stock.",
    );
    expect(record.name).toContain("Widget");
    expect(record.price).toBe(49);
    expect(record.inStock).toBe(true);
  }, 180_000);

  it("D19: rubric grader passes the correct+cited sample", async () => {
    const verdict = await gradeSample(RUBRIC_SAMPLES[0]!);
    expect(verdict.score).toBe(1);
  }, 180_000);
});