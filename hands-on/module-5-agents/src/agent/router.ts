import { z } from "zod";
import { chat, type ChatFn } from "../llm/ollama.js";

/**
 * D61: router. A small, low-temperature call classifies the request so the
 * expensive path (agent + tools) only runs when it is actually needed:
 * - rag:  answer from the indexed documents
 * - tool: needs an action or live/system data (tickets, collections)
 * - chat: greeting/smalltalk — answer directly, no tools, no retrieval
 */
export const INTENTS = ["rag", "tool", "chat"] as const;
export type Intent = (typeof INTENTS)[number];

export const RouterVerdictSchema = z
  .object({
    intent: z.enum(INTENTS),
    reason: z.string().trim().min(1),
  })
  .strict();

export type RouterVerdict = z.infer<typeof RouterVerdictSchema>;

export const ROUTER_SYSTEM_TEMPLATE =
  "You classify user requests for a routing system. Reply with JSON only: {\"intent\": \"rag\"|\"tool\"|\"chat\", \"reason\": \"<one short sentence>\"}. " +
  "Use rag when the answer is factual knowledge from product documents (handbook, billing guide, policy). " +
  "Use tool when the user wants an action performed or live system data (create a ticket, list collections). " +
  "Listing items that exist only in a system (collections, tickets, records) is tool, even phrased as a plain question; " +
  "listing facts documented in the handbook or guides (providers, prices, hours, error codes) is rag. " +
  "Explaining what a term, error code, price, or policy means is rag, even though it requires looking it up in the documents. " +
  "Use chat for greetings and smalltalk that need no documents and no actions.";

export function parseRouterOutput(text: string): RouterVerdict {
  const stripped = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  let raw: unknown;
  try {
    raw = JSON.parse(stripped);
  } catch (cause) {
    throw new Error(`Router did not return valid JSON: ${String(cause)}`);
  }
  const parsed = RouterVerdictSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Invalid router verdict: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
    );
  }
  return parsed.data;
}

export async function classifyIntent(question: string, complete: ChatFn = chat): Promise<RouterVerdict> {
  const raw = await complete(
    [
      { role: "system", content: ROUTER_SYSTEM_TEMPLATE },
      { role: "user", content: question },
    ],
    { temperature: 0 },
  );
  return parseRouterOutput(raw);
}
