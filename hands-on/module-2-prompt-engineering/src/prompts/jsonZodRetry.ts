import { z } from "zod";
import { nativeChat, type ChatMessage, type CompleteFn } from "../llm/client.js";

/** D18: JSON mode (schema in prompt) + Zod validation + one capped repair retry. */
export const PRODUCT_SYSTEM_TEMPLATE =
  "Extract a product record from the text. Reply with JSON only, no markdown fences.\n" +
  'Schema: {"name": string, "price": integer|null, "inStock": boolean}\n' +
  "Rules: name is the product name; price is the whole-dollar price or null if not stated; " +
  "inStock is true only if the text says it is available/in stock. No extra keys.";

export const ProductRecordSchema = z
  .object({
    name: z.string().trim().min(1),
    price: z.number().int().nonnegative().nullable(),
    inStock: z.boolean(),
  })
  .strict();

export type ProductRecord = z.infer<typeof ProductRecordSchema>;

export function parseProductOutput(text: string): ProductRecord {
  const stripped = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
  let raw: unknown;
  try {
    raw = JSON.parse(stripped);
  } catch (cause) {
    throw new Error(`Model did not return valid JSON: ${String(cause)}`);
  }
  const parsed = ProductRecordSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `Validation failed: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
    );
  }
  return parsed.data;
}

export async function extractProduct(
  text: string,
  complete: CompleteFn = nativeChat,
  maxAttempts = 2,
): Promise<{ record: ProductRecord; attempts: number }> {
  const base: ChatMessage[] = [
    { role: "system", content: PRODUCT_SYSTEM_TEMPLATE },
    { role: "user", content: text },
  ];

  let lastError: Error | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const messages: ChatMessage[] =
      attempt === 1 || !lastError
        ? base
        : [
            ...base,
            {
              role: "user",
              content: `Your previous reply failed validation: ${lastError.message}. Reply again with corrected JSON only, matching the schema exactly.`,
            },
          ];
    const raw = await complete(messages, { temperature: 0, numPredict: 128 });
    try {
      return { record: parseProductOutput(raw), attempts: attempt };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }
  throw lastError ?? new Error("JSON extraction failed");
}