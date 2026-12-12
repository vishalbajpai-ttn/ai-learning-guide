import { createHash } from "node:crypto";
import { env } from "../config/env.js";
import { COT_SYSTEM_TEMPLATE } from "./cotScratchpad.js";
import { FEWSHOT_SYSTEM_TEMPLATE } from "./fewShotExtractor.js";
import { PRODUCT_SYSTEM_TEMPLATE } from "./jsonZodRetry.js";
import { RUBRIC_SYSTEM_TEMPLATE } from "./rubricGrader.js";

/**
 * D20: prompt version registry.
 * Version is what humans intend to track; the SHA-256 hash is what was
 * actually run — log both, with model + sampling params, on every call.
 */
export function hashPromptTemplate(template: string): string {
  return createHash("sha256").update(template, "utf8").digest("hex");
}

export type PromptVersionEntry = {
  id: string;
  version: number;
  template: string;
  sha256: string;
};

function entry(id: string, version: number, template: string): PromptVersionEntry {
  return { id, version, template, sha256: hashPromptTemplate(template) };
}

export const PROMPT_VERSIONS: PromptVersionEntry[] = [
  entry("fewshot-extract", 1, FEWSHOT_SYSTEM_TEMPLATE),
  entry("cot-scratchpad", 1, COT_SYSTEM_TEMPLATE),
  entry("json-zod-retry", 1, PRODUCT_SYSTEM_TEMPLATE),
  entry("rubric-grader", 1, RUBRIC_SYSTEM_TEMPLATE),
];

export function getPromptVersion(id: string): PromptVersionEntry {
  const found = PROMPT_VERSIONS.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown prompt id: ${id}`);
  return found;
}

/** One JSON line on stderr per prompt call (stdout stays clean for results). */
export function logPromptVersion(
  promptEntry: PromptVersionEntry,
  params: { model?: string; temperature: number },
): void {
  process.stderr.write(
    `${JSON.stringify({
      type: "prompt_version",
      promptId: promptEntry.id,
      version: promptEntry.version,
      sha256: promptEntry.sha256,
      model: params.model ?? env.CHAT_MODEL,
      temperature: params.temperature,
    })}\n`,
  );
}