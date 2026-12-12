import { randomUUID } from "node:crypto";

/**
 * D12: per-stage spans. This recorder emits OTEL-shaped span records
 * (traceId, span name, duration, attributes) as JSON so the pipeline stays
 * dependency-light here; Module 8 wires the same boundaries into the real
 * OpenTelemetry SDK.
 */
export type SpanRecord = {
  traceId: string;
  span: string;
  durationMs: number;
  attrs: Record<string, string | number | boolean>;
};

export class TraceRecorder {
  readonly traceId = randomUUID();
  readonly spans: SpanRecord[] = [];

  async run<T>(
    span: string,
    attrs: Record<string, string | number | boolean>,
    fn: () => Promise<T>,
  ): Promise<T> {
    const started = Date.now();
    try {
      const result = await fn();
      this.spans.push({ traceId: this.traceId, span, durationMs: Date.now() - started, attrs });
      return result;
    } catch (error) {
      this.spans.push({
        traceId: this.traceId,
        span,
        durationMs: Date.now() - started,
        attrs: { ...attrs, error: true },
      });
      throw error;
    }
  }

  /** Total ms per span name, for latency profile tables. */
  totalsBySpan(): Map<string, number> {
    const totals = new Map<string, number>();
    for (const s of this.spans) {
      totals.set(s.span, (totals.get(s.span) ?? 0) + s.durationMs);
    }
    return totals;
  }
}
