import { describe, expect, it } from "vitest";
import { parseJudgeOutput } from "../src/eval/judge.js";

describe("judge output parsing (D11)", () => {
  it("parses plain and fenced JSON verdicts", () => {
    expect(parseJudgeOutput('{"score": 1, "reason": "ok"}')).toEqual({ score: 1, reason: "ok" });
    expect(parseJudgeOutput('```json\n{"score": 0, "reason": "unsupported"}\n```')).toEqual({
      score: 0,
      reason: "unsupported",
    });
  });

  it("rejects scores other than 0 or 1", () => {
    expect(() => parseJudgeOutput('{"score": 2, "reason": "too generous"}')).toThrow(/Invalid judge verdict/);
  });

  it("throws a clear error on non-JSON output", () => {
    expect(() => parseJudgeOutput("The answer looks fine to me.")).toThrow(/did not return valid JSON/);
  });
});
