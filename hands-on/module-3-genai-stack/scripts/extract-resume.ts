#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { extractSkillsFromResume } from "../src/llm/resumeExtractor.js";
import { mapToLlmError } from "../src/llm/errors.js";

async function readResumeInput(pathArg: string | undefined): Promise<string> {
  if (pathArg) {
    return readFile(pathArg, "utf8");
  }
  const chunks: string[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(String(chunk));
  }
  return chunks.join("");
}

async function main(): Promise<void> {
  const pathArg = process.argv[2];
  const resumeText = (await readResumeInput(pathArg)).trim();
  if (!resumeText) {
    process.stderr.write(
      "Usage: npm run extract:resume -- [path/to/resume.txt]\n       (or pipe resume text on stdin)\n",
    );
    process.exit(1);
  }

  const result = await extractSkillsFromResume(resumeText);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
}

main().catch((error) => {
  const mapped = mapToLlmError(error);
  process.stderr.write(`${mapped.name}: ${mapped.message}\n`);
  process.exit(1);
});