import { nativeChat, type ChatMessage, type CompleteFn } from "../llm/client.js";

/** D16: few-shot extractor — examples teach format, the null case, and units. */
export const FEWSHOT_EXAMPLES = [
  {
    text: "Customers may return items within 30 days of purchase.",
    output: { days: 30 },
  },
  {
    text: "Annual subscribers may cancel within 14 days for a full refund.",
    output: { days: 14 },
  },
  {
    text: "Standard shipping takes 3 to 5 business days.",
    output: { days: null },
  },
] as const;

export const FEWSHOT_SYSTEM_TEMPLATE =
  "Extract the policy day-count (return/refund/cancel window in days) from the text. " +
  "Reply with JSON only, exactly like the examples: {\"days\": <integer|null>}. " +
  "Use null when the text gives no such window. Do not add explanations.\n\nExamples:\n" +
  FEWSHOT_EXAMPLES.map(
    (e) => `Text: ${e.text}\nOutput: ${JSON.stringify(e.output)}`,
  ).join("\n\n");

export function buildFewShotMessages(text: string): ChatMessage[] {
  const messages: ChatMessage[] = [
    { role: "system", content: FEWSHOT_SYSTEM_TEMPLATE },
  ];
  for (const example of FEWSHOT_EXAMPLES) {
    messages.push({ role: "user", content: example.text });
    messages.push({ role: "assistant", content: JSON.stringify(example.output) });
  }
  messages.push({ role: "user", content: text });
  return messages;
}

export function parseDaysOutput(text: string): { days: number | null } {
  const stripped = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  const raw: unknown = JSON.parse(stripped);
  if (typeof raw !== "object" || raw === null || !("days" in raw)) {
    throw new Error(`Expected {"days": ...}, got: ${text.slice(0, 120)}`);
  }
  const days = (raw as { days: unknown }).days;
  if (days !== null && (!Number.isInteger(days) || (days as number) < 0)) {
    throw new Error(`days must be a non-negative integer or null, got ${String(days)}`);
  }
  return { days: days as number | null };
}

export async function extractDaysFewShot(
  text: string,
  complete: CompleteFn = nativeChat,
): Promise<{ days: number | null }> {
  const raw = await complete(buildFewShotMessages(text), {
    temperature: 0,
    numPredict: 64,
  });
  return parseDaysOutput(raw);
}