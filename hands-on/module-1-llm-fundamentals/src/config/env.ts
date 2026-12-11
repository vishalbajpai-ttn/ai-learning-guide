import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  OLLAMA_HOST: z.string().url().default("http://127.0.0.1:11434"),
  CHAT_MODEL: z.string().min(1).default("llama3.2"),
  // Default sampling temperature when a call doesn't pass one explicitly.
  // Experiment scripts (D09/D11/D12/D13) pin their own temperatures by design.
  LLM_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.8),
  // Toggle for the Prevention #1 system prompt in hallucination:prevented.
  // "true" adds the rule (allow refusal / unknown), "false" removes it entirely.
  GROUNDING_RULE_ENABLED: z
    .enum(["true", "false"])
    .transform((v) => v === "true")
    .default(true),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (i) => `  - ${i.path.join(".")}: ${i.message}`,
    );
    throw new Error(`Invalid environment:\n${lines.join("\n")}`);
  }
  return parsed.data;
}

export const env = loadEnv();

export function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}