import { describe, expect, it } from "vitest";
import { parseRouterOutput } from "../src/agent/router.js";

describe("router output parsing (D61)", () => {
  it("parses valid verdicts for each intent", () => {
    expect(parseRouterOutput('{"intent":"rag","reason":"docs question"}').intent).toBe("rag");
    expect(parseRouterOutput('```json\n{"intent":"tool","reason":"create ticket"}\n```').intent).toBe("tool");
    expect(parseRouterOutput('{"intent":"chat","reason":"greeting"}').intent).toBe("chat");
  });

  it("rejects unknown intents and extra keys", () => {
    expect(() => parseRouterOutput('{"intent":"search","reason":"x"}')).toThrow(/Invalid router verdict/);
    expect(() => parseRouterOutput('{"intent":"rag","reason":"x","extra":1}')).toThrow(/Invalid router verdict/);
  });

  it("throws a clear error on non-JSON output", () => {
    expect(() => parseRouterOutput("rag")).toThrow(/did not return valid JSON/);
  });
});
