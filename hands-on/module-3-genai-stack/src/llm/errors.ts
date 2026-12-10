export type LlmErrorCode =
  | "timeout"
  | "rate-limit"
  | "invalid-output"
  | "provider";

export class LlmError extends Error {
  readonly code: LlmErrorCode;
  readonly cause?: unknown;

  constructor(code: LlmErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = "LlmError";
    this.code = code;
    this.cause = cause;
  }
}

export class TimeoutError extends LlmError {
  constructor(message = "LLM request timed out", cause?: unknown) {
    super("timeout", message, cause);
    this.name = "TimeoutError";
  }
}

export class RateLimitError extends LlmError {
  readonly retryAfterMs?: number;

  constructor(message = "LLM rate limited", retryAfterMs?: number, cause?: unknown) {
    super("rate-limit", message, cause);
    this.name = "RateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}

export class InvalidOutputError extends LlmError {
  constructor(message = "LLM output failed validation", cause?: unknown) {
    super("invalid-output", message, cause);
    this.name = "InvalidOutputError";
  }
}

export class ProviderError extends LlmError {
  constructor(message = "LLM provider error", cause?: unknown) {
    super("provider", message, cause);
    this.name = "ProviderError";
  }
}

export function isRetryableLlmError(error: unknown): boolean {
  if (error instanceof TimeoutError || error instanceof RateLimitError) {
    return true;
  }
  if (error instanceof LlmError) {
    return false;
  }
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("429") || msg.includes("rate limit")) return true;
    if (
      msg.includes("timeout") ||
      msg.includes("econnreset") ||
      msg.includes("fetch failed")
    ) {
      return true;
    }
  }
  return false;
}

export type RetryOptions = {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
};

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Retry only transient failures (timeout, 429). */
export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 200;
  const maxDelayMs = options.maxDelayMs ?? 4_000;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      if (!isRetryableLlmError(error) || attempt === maxAttempts) {
        throw error;
      }
      const retryAfter =
        error instanceof RateLimitError && error.retryAfterMs
          ? error.retryAfterMs
          : Math.min(baseDelayMs * 2 ** (attempt - 1), maxDelayMs);
      await delay(retryAfter);
    }
  }
  throw lastError;
}

export function mapToLlmError(error: unknown): LlmError {
  if (error instanceof LlmError) return error;
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("aborted") || msg.includes("timeout")) {
      return new TimeoutError(error.message, error);
    }
    if (msg.includes("429") || msg.includes("rate limit")) {
      return new RateLimitError(error.message, undefined, error);
    }
  }
  return new ProviderError(
    error instanceof Error ? error.message : "Unknown provider error",
    error,
  );
}