export type UsageRecord = {
  model: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
};

/** Logs to stderr so stdout stays clean for streamed chat. */
export function logUsage(record: UsageRecord): void {
  process.stderr.write(
    `${JSON.stringify({ type: "llm_usage", ...record })}\n`,
  );
}