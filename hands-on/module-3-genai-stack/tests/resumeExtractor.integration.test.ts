import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { extractSkillsFromResume } from "../src/llm/resumeExtractor.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = (name: string) => join(here, "..", "fixtures", name);

const runIntegration = process.env.RUN_LLM_INTEGRATION === "1";

describe.runIf(runIntegration)("extractSkillsFromResume (live LLM)", () => {
  it("finds skills from fixtures/sample-resume.txt", async () => {
    const resume = await readFile(fixture("sample-resume.txt"), "utf8");
    const { skills } = await extractSkillsFromResume(resume);
    expect(skills.length).toBeGreaterThan(0);
    const joined = skills.join(" ").toLowerCase();
    expect(joined).toMatch(/typescript|node|react|postgres|docker/);
  }, 120_000);

  it("returns [] for fixtures/empty-resume.txt", async () => {
    const resume = await readFile(fixture("empty-resume.txt"), "utf8");
    const { skills } = await extractSkillsFromResume(resume);
    expect(skills).toEqual([]);
  }, 120_000);
});