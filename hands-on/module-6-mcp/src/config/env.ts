import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  OLLAMA_HOST: z.string().url().default("http://127.0.0.1:11434"),
  EMBED_MODEL: z.string().min(1).default("nomic-embed-text"),
  CHROMA_URL: z.string().url().default("http://127.0.0.1:8000"),
  CHROMA_TENANT: z.string().min(1).default("default_tenant"),
  CHROMA_DATABASE: z.string().min(1).default("default_database"),
  MCP_ALLOW_COLLECTIONS: z.string().default("corpus_v1"),
  MCP_ALLOW_PATHS: z.string().default("fixtures"),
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

/** Parse a comma-separated allowlist env value. */
export function parseAllowList(raw: string): string[] {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}
