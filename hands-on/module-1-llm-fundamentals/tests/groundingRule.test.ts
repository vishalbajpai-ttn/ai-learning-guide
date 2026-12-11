import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function loadEnvWith(value: string | undefined) {
  vi.resetModules();
  if (value === undefined) {
    vi.stubEnv("GROUNDING_RULE_ENABLED", "");
    delete process.env.GROUNDING_RULE_ENABLED;
  } else {
    vi.stubEnv("GROUNDING_RULE_ENABLED", value);
  }
  const mod = await import("../src/config/env.js");
  return mod.env;
}

describe("GROUNDING_RULE_ENABLED toggle", () => {
  it("parses 'true' as enabled", async () => {
    expect((await loadEnvWith("true")).GROUNDING_RULE_ENABLED).toBe(true);
  });

  it("parses 'false' as disabled (rule removed)", async () => {
    expect((await loadEnvWith("false")).GROUNDING_RULE_ENABLED).toBe(false);
  });

  it("defaults to enabled when unset", async () => {
    expect((await loadEnvWith(undefined)).GROUNDING_RULE_ENABLED).toBe(true);
  });
});