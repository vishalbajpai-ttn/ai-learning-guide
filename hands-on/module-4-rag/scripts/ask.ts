#!/usr/bin/env node
import { TraceRecorder } from "../src/obs/trace.js";
import { askQuestion, streamAsk } from "../src/rag/generate.js";
import { flagArg, hasFlag, questionArg } from "./_shared.js";

/**
 * D13/D40/D42 CLI ask.
 * Usage: npm run ask -- "What is the refund window?"
 *        npm run ask -- --stream --hybrid --rewrite "your question"
 */
async function main(): Promise<void> {
  const question = questionArg();
  if (!question) {
    process.stderr.write('Usage: npm run ask -- [--stream] [--hybrid] [--rewrite] "question"\n');
    process.exit(1);
  }
  const topkRaw = flagArg("topk");
  const topkNum = topkRaw ? Number(topkRaw) : undefined;
  const opts = {
    hybrid: hasFlag("hybrid"),
    rewrite: hasFlag("rewrite"),
    tenantId: flagArg("tenant"),
    topK: topkNum !== undefined && Number.isFinite(topkNum) && topkNum > 0 ? Math.trunc(topkNum) : undefined,
  };

  if (hasFlag("stream")) {
    for await (const delta of streamAsk(question, opts)) {
      process.stdout.write(delta);
    }
    process.stdout.write("\n");
    return;
  }

  const trace = new TraceRecorder();
  const result = await askQuestion(question, { ...opts, trace });
  process.stdout.write(`${result.answer}\n`);
  process.stderr.write(
    `model=${result.model} latencyMs=${result.latencyMs} refused=${result.refused} sources=${result.sources.length}` +
      (result.unknownCitations.length ? ` unknownCitations=${result.unknownCitations.join(",")}` : "") +
      "\n",
  );
  for (const s of result.sources) {
    process.stderr.write(`  [${s.id}] ${s.metadata.title ?? ""} - ${s.metadata.section ?? ""}\n`);
  }
  for (const [span, ms] of trace.totalsBySpan()) {
    process.stderr.write(`  span ${span}: ${ms}ms\n`);
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
