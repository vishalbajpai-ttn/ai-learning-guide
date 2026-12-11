/** Pure helpers for the Module 1 experiments — unit-tested without Ollama. */

export type FactPosition = "start" | "middle" | "end";

export const VAULT_CODE = "7391";
export const VAULT_FACT = `The vault code is ${VAULT_CODE}.`;

/**
 * D11: filler text (~targetChars) with the fact planted at start/middle/end.
 * ~14,000 chars ≈ 3,000 tokens: overflows a 2,048 num_ctx, fits an 8,192 one.
 */
export function buildContextFill(
  position: FactPosition,
  targetChars = 14000,
): string {
  const lines: string[] = [];
  let length = 0;
  for (let i = 1; length < targetChars; i++) {
    const line = `Log line ${i}: the harbour office checked the northern pier and logged the tide height.`;
    lines.push(line);
    length += line.length + 1;
  }
  const filler = lines.join("\n");
  if (position === "start") return `${VAULT_FACT}\n${filler}`;
  if (position === "end") return `${filler}\n${VAULT_FACT}`;
  const half = Math.floor(filler.length / 2);
  return `${filler.slice(0, half)}\n${VAULT_FACT}\n${filler.slice(half)}`;
}

export function detectsFact(answer: string): boolean {
  return answer.includes(VAULT_CODE);
}

export function distinctCount(outputs: string[]): number {
  return new Set(outputs.map((o) => o.trim().toLowerCase())).size;
}

export type Expected =
  | { kind: "contains"; text: string }
  | { kind: "unknown" };

/** Auto-label for D13; anything surprising is flagged "review" for a human. */
export function classifyHallucination(
  answer: string,
  expected: Expected,
): "right" | "review" {
  const a = answer.toLowerCase();
  if (expected.kind === "unknown") {
    return /don't know|do not know|unknown|not (stated|mentioned|specified)/.test(a)
      ? "right"
      : "review";
  }
  return a.includes(expected.text.toLowerCase()) ? "right" : "review";
}

/** D14: parse a structured-output reply into `{ days: number | null }`. */
export function parseDaysOutput(text: string): { days: number | null } {
  const raw: unknown = JSON.parse(text.trim());
  if (typeof raw !== "object" || raw === null || !("days" in raw)) {
    throw new Error(`Expected { days }, got: ${text.slice(0, 120)}`);
  }
  const days = (raw as { days: unknown }).days;
  if (days !== null && (!Number.isInteger(days) || (days as number) < 0)) {
    throw new Error(`days must be a non-negative integer or null, got: ${String(days)}`);
  }
  return { days: days as number | null };
}

export const DAYS_JSON_SCHEMA = {
  type: "object",
  properties: { days: { type: ["integer", "null"] } },
  required: ["days"],
  additionalProperties: false,
} as const;
