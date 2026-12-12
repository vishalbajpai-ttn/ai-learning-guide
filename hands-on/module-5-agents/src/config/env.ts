import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  OLLAMA_HOST: z.string().url().default("http://127.0.0.1:11434"),
  CHAT_MODEL: z.string().min(1).default("llama3.2"),
  EMBED_MODEL: z.string().min(1).default("nomic-embed-text"),
  CHROMA_URL: z.string().url().default("http://127.0.0.1:8000"),
  COLLECTION_NAME: z.string().min(1).default("corpus_v1"),
  CHROMA_TENANT: z.string().min(1).default("default_tenant"),
  CHROMA_DATABASE: z.string().min(1).default("default_database"),
  AGENT_MAX_STEPS: z.coerce.number().int().positive().default(8),
  AGENT_TIMEOUT_MS: z.coerce.number().int().positive().default(180_000),
  AGENT_CONTEXT_BUDGET_TOKENS: z.coerce.number().int().positive().default(6000),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`);
    throw new Error(`Invalid environment:\n${lines.join("\n")}`);
  }
  return parsed.data;
}

export const env = loadEnv();

export function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}
