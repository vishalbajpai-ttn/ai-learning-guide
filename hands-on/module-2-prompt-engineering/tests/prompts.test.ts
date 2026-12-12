import { describe, expect, it, vi } from "vitest";
import type { CompleteFn } from "../src/llm/client.js";
import { parseCotOutput } from "../src/prompts/cotScratchpad.js";
import {
  buildFewShotMessages,
  FEWSHOT_EXAMPLES,
  parseDaysOutput,
} from "../src/prompts/fewShotExtractor.js";
import { extractProduct } from "../src/prompts/jsonZodRetry.js";
import {
  buildRubricUserMessage,
  parseRubricOutput,
  RUBRIC_SAMPLES,
} from "../src/prompts/rubricGrader.js";
import {
  getPromptVersion,
  hashPromptTemplate,
  PROMPT_VERSIONS,
} from "../src/prompts/versions.js";

describe("versions (D20)", () => {
  it("hashes deterministically and changes with the template", () => {
    expect(hashPromptTemplate("abc")).toBe(hashPromptTemplate("abc"));
    expect(hashPromptTemplate("abc")).not.toBe(hashPromptTemplate("abd"));
    expect(hashPromptTemplate("abc")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("registry has unique ids and 4 prompts covering D16-D19", () => {
    const ids = PROMPT_VERSIONS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      expect.arrayContaining([
        "fewshot-extract",
        "cot-scratchpad",
        "json-zod-retry",
        "rubric-grader",
      ]),
    );
    expect(() => getPromptVersion("nope")).toThrow(/Unknown prompt id/);
  });
});

describe("few-shot extractor (D16)", () => {
  it("builds system + 3 example pairs + target, including the null case", () => {
    expect(FEWSHOT_EXAMPLES).toHaveLength(3);
    const messages = buildFewShotMessages("Target text");
    expect(messages).toHaveLength(1 + FEWSHOT_EXAMPLES.length * 2 + 1);
    expect(messages[messages.length - 1]).toEqual({
      role: "user",
      content: "Target text",
    });
    const assistantTexts = messages
      .filter((m) => m.role === "assistant")
      .map((m) => m.content);
    expect(assistantTexts).toContain(JSON.stringify({ days: null }));
  });

  it("parses plain and fenced JSON, rejects non-integer days", () => {
    expect(parseDaysOutput('{"days": 30}')).toEqual({ days: 30 });
    expect(parseDaysOutput('```json\n{"days": null}\n```')).toEqual({ days: null });
    expect(() => parseDaysOutput('{"days": "30"}')).toThrow();
  });
});

describe("CoT scratchpad (D17)", () => {
  it("separates scratchpad from answer and rejects missing tags", () => {
    const parsed = parseCotOutput(
      "<scratchpad>March 11 is 10 days after March 1.</scratchpad><answer>20 days remain</answer>",
    );
    expect(parsed.scratchpad).toContain("March 11");
    expect(parsed.answer).toBe("20 days remain");
    expect(() => parseCotOutput("just an answer, no tags")).toThrow();
  });
});

describe("JSON + Zod retry (D18)", () => {
  const valid = JSON.stringify({ name: "Widget Pro", price: 49, inStock: true });

  it("succeeds on first attempt with valid output", async () => {
    const complete: CompleteFn = vi.fn(async () => valid);
    const { record, attempts } = await extractProduct("text", complete);
    expect(record).toEqual({ name: "Widget Pro", price: 49, inStock: true });
    expect(attempts).toBe(1);
  });

  it("retries once with the validator error, then succeeds", async () => {
    const complete: CompleteFn = vi
      .fn()
      .mockResolvedValueOnce('{"name": 123}') // wrong types + missing keys
      .mockResolvedValueOnce(valid);
    const { record, attempts } = await extractProduct("text", complete);
    expect(record.name).toBe("Widget Pro");
    expect(attempts).toBe(2);
    expect(complete).toHaveBeenCalledTimes(2);
  });

  it("stops at the attempt cap and throws", async () => {
    const complete: CompleteFn = vi.fn(async () => "not json");
    await expect(extractProduct("text", complete, 2)).rejects.toThrow();
    expect(complete).toHaveBeenCalledTimes(2);
  });
});

describe("rubric grader (D19)", () => {
  it("builds user message with chunk ids and artifact only", () => {
    const msg = buildRubricUserMessage(RUBRIC_SAMPLES[0]!);
    expect(msg).toContain("chunk_monthly");
    expect(msg).toContain(RUBRIC_SAMPLES[0]!.answer);
    expect(msg).not.toContain("Score 1 ONLY");
  });

  it("parses verdicts and rejects score=2", () => {
    expect(parseRubricOutput('{"score": 1, "reason": "ok"}')).toEqual({
      score: 1,
      reason: "ok",
    });
    expect(() => parseRubricOutput('{"score": 2, "reason": "x"}')).toThrow();
  });
});