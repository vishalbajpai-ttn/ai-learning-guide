import { z } from "zod";
import { complete } from "./client.js";
import { InvalidOutputError } from "./errors.js";
import {
  RESUME_SKILLS_SYSTEM,
  resumeSkillsUserMessage,
} from "../prompts/resumeSkills.js";

export const SkillsResultSchema = z.object({
  skills: z
    .array(z.string())
    .transform((items) => {
      const trimmed = items.map((s) => s.trim()).filter((s) => s.length > 0);
      return [...new Set(trimmed)];
    }),
});

export type SkillsResult = z.infer<typeof SkillsResultSchema>;

/** Parse model text (JSON, optional markdown fences) — testable without calling the LLM. */
export function parseSkillsModelOutput(text: string): SkillsResult {
  const stripped = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  let raw: unknown;
  try {
    raw = JSON.parse(stripped);
  } catch (cause) {
    throw new InvalidOutputError("Model did not return valid JSON", cause);
  }
  const parsed = SkillsResultSchema.safeParse(raw);
  if (!parsed.success) {
    throw new InvalidOutputError(parsed.error.message, parsed.error);
  }
  return parsed.data;
}

export async function extractSkillsFromResume(
  resumeText: string,
  abortSignal?: AbortSignal,
): Promise<SkillsResult> {
  const messages = [
    { role: "system" as const, content: RESUME_SKILLS_SYSTEM },
    { role: "user" as const, content: resumeSkillsUserMessage(resumeText) },
  ];

  let lastError: InvalidOutputError | undefined;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const repairHint =
      attempt === 2 && lastError
        ? `\n\nPrevious output failed validation: ${lastError.message}. Fix the JSON.`
        : "";
    const { text } = await complete({
      messages:
        attempt === 1
          ? messages
          : [
              ...messages,
              {
                role: "user" as const,
                content: repairHint,
              },
            ],
      temperature: 0,
      maxOutputTokens: 512,
      abortSignal,
    });
    try {
      return parseSkillsModelOutput(text);
    } catch (error) {
      if (error instanceof InvalidOutputError) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw lastError ?? new InvalidOutputError("Failed to extract skills");
}