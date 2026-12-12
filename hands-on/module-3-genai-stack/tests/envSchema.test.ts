import { describe, expect, it } from "vitest";
import { envSchema } from "../src/config/env.js";

/**
 * D23: same schema loadEnv() enforces at startup. Testing the schema
 * proves invalid env fails fast, without spawning a subprocess.
 * Note: process.env may carry real values here, so parse explicit objects.
 */
describe("envSchema (D23)", () => {
  it("defaults to Ollama with no variables set", () => {
    const parsed = envSchema.parse({});

    expect(parsed.LLM_PROVIDER).toBe("ollama");
    expect(parsed.OLLAMA_HOST).toBe("http://127.0.0.1:11434");
    expect(parsed.OLLAMA_MODEL).toBe("llama3.2");
  });

  it("accepts openai provider when an API key is present", () => {
    const parsed = envSchema.parse({
      LLM_PROVIDER: "openai",
      OPENAI_API_KEY: "test-key",
    });

    expect(parsed.LLM_PROVIDER).toBe("openai");
  });

  it("rejects openai provider without an API key", () => {
    const result = envSchema.safeParse({ LLM_PROVIDER: "openai" });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(JSON.stringify(result.error.issues)).toContain("OPENAI_API_KEY");
    }
  });

  it("rejects temperatures outside 0–2", () => {
    expect(envSchema.safeParse({ LLM_COMPLETE_TEMPERATURE: "3" }).success).toBe(false);
    expect(envSchema.safeParse({ LLM_CHAT_TEMPERATURE: "-1" }).success).toBe(false);
  });

  it("rejects unknown providers and bad URLs", () => {
    expect(envSchema.safeParse({ LLM_PROVIDER: "anthropic" }).success).toBe(false);
    expect(envSchema.safeParse({ OLLAMA_HOST: "not-a-url" }).success).toBe(false);
  });
});
