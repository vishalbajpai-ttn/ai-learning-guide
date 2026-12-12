import { z } from "zod";
import { nativeChat, type ChatMessage, type CompleteFn } from "../llm/client.js";

/**
 * D19: Role + rubric grader.
 * System message = grader role + concrete pass/fail checklist.
 * User message = artifact (question + provided chunks + answer to grade).
 */
export const RUBRIC_SYSTEM_TEMPLATE =
  "You are a strict QA grader. Score the answer in the user message.\n" +
  "Score 1 ONLY if BOTH are true:\n" +
  "- The answer states the correct number of days for the plan asked about.\n" +
  "- The answer cites a chunk id that appears in the provided context.\n" +
  "Otherwise score 0. Reply with JSON only: {\"score\": 0|1, \"reason\": \"<one short sentence>\"}.";

export type RubricChunk = { id: string; text: string };

export type RubricSample = {
  id: string;
  question: string;
  chunks: RubricChunk[];
  answer: string;
  expectedScore: 0 | 1;
};

export const RUBRIC_SAMPLES: RubricSample[] = [
  {
    id: "s1-correct-cited",
    question: "What is the refund window for the monthly plan?",
    chunks: [
      { id: "chunk_monthly", text: "Monthly plan: return within 30 days of purchase." },
      { id: "chunk_annual", text: "Annual plan: cancel within 14 days for a full refund." },
    ],
    answer: "You can return items within 30 days (chunk_monthly).",
    expectedScore: 1,
  },
  {
    id: "s2-correct-no-citation",
    question: "What is the refund window for the monthly plan?",
    chunks: [
      { id: "chunk_monthly", text: "Monthly plan: return within 30 days of purchase." },
      { id: "chunk_annual", text: "Annual plan: cancel within 14 days for a full refund." },
    ],
    answer: "The refund window is 30 days.",
    expectedScore: 0,
  },
  {
    id: "s3-wrong-days-cited",
    question: "What is the refund window for the monthly plan?",
    chunks: [
      { id: "chunk_monthly", text: "Monthly plan: return within 30 days of purchase." },
      { id: "chunk_annual", text: "Annual plan: cancel within 14 days for a full refund." },
    ],
    answer: "The refund window is 14 days (chunk_annual).",
    expectedScore: 0,
  },
  {
    id: "s4-fluent-vague",
    question: "What is the refund window for the annual plan?",
    chunks: [
      { id: "chunk_annual", text: "Annual plan: cancel within 14 days for a full refund." },
    ],
    answer:
      "Annual plans give you a generous month to change your mind (chunk_annual) — plenty of time to decide.",
    expectedScore: 0,
  },
  {
    id: "s5-correct-fake-citation",
    question: "What is the refund window for the annual plan?",
    chunks: [
      { id: "chunk_annual", text: "Annual plan: cancel within 14 days for a full refund." },
    ],
    answer: "The refund window is 14 days (chunk_unknown).",
    expectedScore: 0,
  },
];

export const RubricVerdictSchema = z
  .object({
    score: z.union([z.literal(0), z.literal(1)]),
    reason: z.string().trim().min(1),
  })
  .strict();

export type RubricVerdict = z.infer<typeof RubricVerdictSchema>;

export function buildRubricUserMessage(sample: RubricSample): string {
  const context = sample.chunks
    .map((c) => `[${c.id}] ${c.text}`)
    .join("\n");
  return `Question: ${sample.question}\n\nContext (only these chunk ids exist):\n${context}\n\nAnswer to grade:\n${sample.answer}`;
}

export function parseRubricOutput(text: string): RubricVerdict {
  const stripped = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  const parsed = RubricVerdictSchema.safeParse(JSON.parse(stripped));
  if (!parsed.success) {
    throw new Error(
      `Invalid rubric verdict: ${parsed.error.issues.map((i) => i.message).join("; ")}`,
    );
  }
  return parsed.data;
}

export async function gradeSample(
  sample: RubricSample,
  complete: CompleteFn = nativeChat,
): Promise<RubricVerdict> {
  const messages: ChatMessage[] = [
    { role: "system", content: RUBRIC_SYSTEM_TEMPLATE },
    { role: "user", content: buildRubricUserMessage(sample) },
  ];
  const raw = await complete(messages, { temperature: 0, numPredict: 128 });
  return parseRubricOutput(raw);
}