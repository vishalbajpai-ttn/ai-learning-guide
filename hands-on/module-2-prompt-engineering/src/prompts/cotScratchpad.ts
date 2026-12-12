import { nativeChat, type ChatMessage, type CompleteFn } from "../llm/client.js";

/** D17: chain-of-thought with a hidden scratchpad (reasoning kept in logs only). */
export const COT_SYSTEM_TEMPLATE =
  "Answer the question. First reason step by step inside <scratchpad>...</scratchpad> tags. " +
  "Then give the final answer only inside <answer>...</answer> tags. " +
  "Keep the scratchpad brief: name the relevant facts, then compute.";

export const COT_QUESTION =
  "Policy: the monthly plan return window is 30 days from the purchase date. " +
  "A customer purchased 10 days ago. How many days remain in the return window?";

export type CotResult = { scratchpad: string; answer: string };

export function parseCotOutput(text: string): CotResult {
  const scratch = text.match(/<scratchpad>([\s\S]*?)<\/scratchpad>/i);
  const answer = text.match(/<answer>([\s\S]*?)<\/answer>/i);
  if (!scratch || !answer) {
    throw new Error(
      `Expected <scratchpad>...</scratchpad> and <answer>...</answer>, got: ${text.slice(0, 200)}`,
    );
  }
  return { scratchpad: scratch[1]!.trim(), answer: answer[1]!.trim() };
}

export function buildCotMessages(question: string): ChatMessage[] {
  return [
    { role: "system", content: COT_SYSTEM_TEMPLATE },
    { role: "user", content: question },
  ];
}

/** Returns both parts; callers show `answer` to users and log `scratchpad` server-side. */
export async function answerWithScratchpad(
  question: string = COT_QUESTION,
  complete: CompleteFn = nativeChat,
): Promise<CotResult> {
  const raw = await complete(buildCotMessages(question), {
    temperature: 0,
    numPredict: 256,
  });
  return parseCotOutput(raw);
}