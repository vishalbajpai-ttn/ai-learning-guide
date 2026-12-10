import { describe, expect, it } from "vitest";
import {
  parseSkillsModelOutput,
  SkillsResultSchema,
} from "../src/llm/resumeExtractor.js";
import { InvalidOutputError } from "../src/llm/errors.js";

describe("parseSkillsModelOutput", () => {
  it("parses plain JSON", () => {
    expect(parseSkillsModelOutput('{"skills":["Go","Rust"]}')).toEqual({
      skills: ["Go", "Rust"],
    });
  });

  it("strips markdown code fences", () => {
    const raw = "```json\n{\"skills\": [\"Docker\"]}\n```";
    expect(parseSkillsModelOutput(raw)).toEqual({ skills: ["Docker"] });
  });

  it("throws InvalidOutputError on non-JSON", () => {
    expect(() => parseSkillsModelOutput("not json")).toThrow(InvalidOutputError);
  });

  it("throws InvalidOutputError when skills is not an array", () => {
    expect(() => parseSkillsModelOutput('{"skills":"typescript"}')).toThrow(
      InvalidOutputError,
    );
  });
});

describe("SkillsResultSchema empty resume", () => {
  it("allows an empty skills list", () => {
    expect(SkillsResultSchema.parse({ skills: [] })).toEqual({ skills: [] });
  });
});