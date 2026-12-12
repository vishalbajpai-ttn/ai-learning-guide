import { z } from "zod";
import { chat, type CompleteFn } from "../llm/ollama.js";
import type { RetrievedChunk } from "../types.js";

/**
 * D11 generation metrics: LLM-as-judge faithfulness, reusing the Module 2
 * (D19) rubric pattern. Score 1 only when the answer is supported by the
 * retrieved chunks AND every cited id exists in the retrieved set.
 */
export const JUDGE_SYSTEM_TEMPLATE =
  "You are a strict QA grader. Score the answer in the user message.\n" +
  "Score 1 ONLY if BOTH are true:\n" +
  "- Every factual claim in the answer is supported by the provided chunks.\n" +
  "- Every cited chunk id in the answer appears in the provided chunk ids.\n" +
  "Otherwise score 0. Reply with JSON only: {\"score\": 0|1, \"reason\": \"<one short sentence>\"}.";

export const JudgeVerdictSchema = z
  .object({
    score: z.union([z.literal(0), z.literal(1)]),
    reason: z.string().trim().min(1),
  })
  .strict();

export type JudgeVerdict = z.infer<typeof JudgeVerdictSchema>;

export function parseJudgeOutput(text: string): JudgeVerdict {
  const stripped = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  let raw: unknown;
  try {
    raw = JSON.parse(stripped);
  } catch (cause) {
    throw new Error(`Judge did not return valid JSON: ${String(cause)}`);
  }
  const parsed = JudgeVerdictSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Invalid judge verdict: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
    );
  }
  return parsed.data;
}

export async function judgeFaithfulness(
  input: { question: string; hits: RetrievedChunk[]; answer: string },
  complete: CompleteFn = chat,
): Promise<JudgeVerdict> {
  const context = input.hits.map((h) => `[${h.id}] ${h.text}`).join("\n\n");
  const userMessage =
    `Question: ${input.question}\n\nChunks:\n${context}\n\nAnswer to grade:\n${input.answer}`;
  const raw = await complete(
    [
      { role: "system", content: JUDGE_SYSTEM_TEMPLATE },
      { role: "user", content: userMessage },
    ],
    { temperature: 0, numPredict: 128 },
  );
  return parseJudgeOutput(raw);
}
