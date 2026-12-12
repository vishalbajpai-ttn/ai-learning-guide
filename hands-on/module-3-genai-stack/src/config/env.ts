import "dotenv/config";
import { z } from "zod";

export const envSchema = z
  .object({
    LLM_PROVIDER: z.enum(["ollama", "openai"]).default("ollama"),
    OLLAMA_HOST: z.string().url().default("http://127.0.0.1:11434"),
    OLLAMA_MODEL: z.string().min(1).default("llama3.2"),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_MODEL: z.string().min(1).default("gpt-4o-mini"),
    LLM_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
    LLM_CHAT_TEMPERATURE: z.coerce
      .number()
      .min(0)
      .max(2)
      .default(0.7),
    LLM_COMPLETE_TEMPERATURE: z.coerce
      .number()
      .min(0)
      .max(2)
      .default(0),
  })
  .superRefine((data, ctx) => {
    if (data.LLM_PROVIDER === "openai" && !data.OPENAI_API_KEY?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "OPENAI_API_KEY is required when LLM_PROVIDER=openai",
        path: ["OPENAI_API_KEY"],
      });
    }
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