import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  OLLAMA_HOST: z.string().url().default("http://127.0.0.1:11434"),
  CHAT_MODEL: z.string().min(1).default("llama3.2"),
  LLM_TEMPERATURE: z.coerce.number().min(0).max(2).default(0),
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