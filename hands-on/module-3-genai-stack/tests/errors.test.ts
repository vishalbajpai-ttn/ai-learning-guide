import { describe, expect, it, vi } from "vitest";
import {
  InvalidOutputError,
  ProviderError,
  RateLimitError,
  TimeoutError,
  isRetryableLlmError,
  withRetry,
} from "../src/llm/errors.js";

describe("isRetryableLlmError", () => {
  it("retries timeout and rate-limit only", () => {
    expect(isRetryableLlmError(new TimeoutError())).toBe(true);
    expect(isRetryableLlmError(new RateLimitError())).toBe(true);
    expect(isRetryableLlmError(new InvalidOutputError())).toBe(false);
    expect(isRetryableLlmError(new ProviderError("400 bad request"))).toBe(false);
  });
});

describe("withRetry", () => {
  it("retries transient errors with backoff", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new TimeoutError())
      .mockResolvedValueOnce("ok");

    const result = await withRetry(fn, { maxAttempts: 3, baseDelayMs: 1 });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("does not retry invalid-output", async () => {
    const fn = vi.fn().mockRejectedValue(new InvalidOutputError());

    await expect(withRetry(fn, { maxAttempts: 3, baseDelayMs: 1 })).rejects.toBeInstanceOf(
      InvalidOutputError,
    );
    expect(fn).toHaveBeenCalledTimes(1);
  });
});