import { describe, expect, it } from "vitest";
import { toSdkPrompt } from "../src/llm/client.js";

describe("toSdkPrompt", () => {
  it("moves system role to instructions", () => {
    const result = toSdkPrompt([
      { role: "system", content: "Extract skills." },
      { role: "user", content: "Resume text here." },
    ]);
    expect(result.instructions).toBe("Extract skills.");
    expect(result.messages).toEqual([
      { role: "user", content: "Resume text here." },
    ]);
  });

  it("joins multiple system messages", () => {
    const result = toSdkPrompt([
      { role: "system", content: "Rule A" },
      { role: "system", content: "Rule B" },
      { role: "user", content: "Hi" },
    ]);
    expect(result.instructions).toBe("Rule A\n\nRule B");
  });
});