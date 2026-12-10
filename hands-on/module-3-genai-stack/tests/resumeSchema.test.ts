import { describe, expect, it } from "vitest";
import { SkillsResultSchema } from "../src/llm/resumeExtractor.js";

describe("SkillsResultSchema", () => {
  it("trims, dedupes, and drops empty strings", () => {
    const parsed = SkillsResultSchema.parse({
      skills: [" TypeScript ", "TypeScript", "", "  Node.js  "],
    });
    expect(parsed.skills).toEqual(["TypeScript", "Node.js"]);
  });
});