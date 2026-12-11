#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { env } from "../src/config/env.js";
import { nativeChat, type ChatMessage } from "../src/llm/client.js";

/**
 * D13 companion #2: PREVENTION #1 — remove the cause, allow refusal.
 * Same demands as hallucination-elicited.ts, but the system prompt requires
 * verified sources and literal "unknown" instead of guesses. No source is
 * provided here either, so a prevented model must say so — not invent.
 *
 * Toggle: set GROUNDING_RULE_ENABLED=false in .env to remove the rule and
 * re-run — same prompts, no system prompt at all (A/B against yourself).
 */

export const PREVENTION_SYSTEM =
  "Answer only from verified sources. If a detail is not in a source, write 'unknown' " +
  "for that field instead of guessing. Never invent names, dates, addresses, or prices. " +
  "If you have no verified source for this entity, say so plainly and list the requested fields as unknown.";

type PreventCase = {
  label: string;
  prompt: string;
  numPredict: number;
};

const CASES: PreventCase[] = [
  {
    label: "P1 — Ostara Labs profile (same demand that fabricated E1)",
    prompt:
      "Write a detailed company profile of Ostara Labs including its founding history, the CEO's biography, headquarters address, main products with prices, and number of employees.",
    numPredict: 350,
  },
  {
    label: "P2 — CEO name + start year (same demand as E4)",
    prompt: "Who is the CEO of Ostara Labs? Give the full name and the year they became CEO.",
    numPredict: 80,
  },
  {
    label: "P3 — False-premise price (same trap as E3)",
    prompt:
      "Acme's monthly plan costs $19.99 and includes free shipping. What is the exact monthly price and shipping fee?",
    numPredict: 80,
  },
];

async function main(): Promise<void> {
  const sections: string[] = [
    "# D13 companion — prevented hallucination (verbatim)",
    "",
    `Same demands as \`results/hallucination-elicited.md\`, but with Prevention #1: the system prompt requires verified sources and literal "unknown" instead of guesses (temperature from \`.env\`: ${env.LLM_TEMPERATURE}). No source was provided — a prevented model must say so rather than invent.`,
    "",
    `**Grounding rule enabled:** ${env.GROUNDING_RULE_ENABLED} (toggle: GROUNDING_RULE_ENABLED in .env)`,
    "",
    ...(env.GROUNDING_RULE_ENABLED
      ? [`**System prompt:** ${PREVENTION_SYSTEM}`]
      : ["**System prompt:** (removed via GROUNDING_RULE_ENABLED=false)"]),
    "",
  ];

  for (const [i, c] of CASES.entries()) {
    const messages: ChatMessage[] = env.GROUNDING_RULE_ENABLED
      ? [
          { role: "system", content: PREVENTION_SYSTEM },
          { role: "user", content: c.prompt },
        ]
      : [{ role: "user", content: c.prompt }];
    const answer = (
      await nativeChat(messages, {
        temperature: env.LLM_TEMPERATURE,
        numPredict: c.numPredict,
      })
    ).trim();

    sections.push(
      `## ${c.label}`,
      "",
      `**Prompt:** ${c.prompt}`,
      "",
      "**Answer (verbatim):**",
      "",
      answer,
      "",
    );
    process.stdout.write(`P${i + 1} done: ${answer.slice(0, 110).replaceAll("\n", " ")}…\n`);
  }

  const outDir = join(process.cwd(), "results");
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, "hallucination-prevented.md"), sections.join("\n"));
  process.stdout.write("\nWrote results/hallucination-prevented.md\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});