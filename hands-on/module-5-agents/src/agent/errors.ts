/** Typed agent errors (Module 3 taxonomy pattern, agent-specific codes). */
export type AgentErrorCode = "max-steps" | "timeout" | "tool-not-found" | "invalid-args" | "provider";

export class AgentError extends Error {
  readonly code: AgentErrorCode;
  trace?: unknown;

  constructor(code: AgentErrorCode, message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = "AgentError";
    this.code = code;
    if (options?.cause !== undefined) (this as { cause?: unknown }).cause = options.cause;
  }
}

export class MaxStepsError extends AgentError {
  constructor(maxSteps: number) {
    super("max-steps", `Agent exceeded max steps (${maxSteps}) without a final answer`);
    this.name = "MaxStepsError";
  }
}

export class AgentTimeoutError extends AgentError {
  constructor(message = "Agent timed out") {
    super("timeout", message);
    this.name = "AgentTimeoutError";
  }
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    return msg.includes("abort") || msg.includes("timeout") || error.name === "AbortError";
  }
  return false;
}
