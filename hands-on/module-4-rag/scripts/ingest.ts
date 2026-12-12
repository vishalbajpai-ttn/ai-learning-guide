#!/usr/bin/env node
import { TraceRecorder } from "../src/obs/trace.js";
import { ingestFiles } from "../src/rag/ingest.js";
import { chromaHeartbeat, deleteCollectionByName, ensureCollection } from "../src/ingest/chroma.js";
import { env } from "../src/config/env.js";
import { defaultCorpusFiles, embeddingCache, flagArg, writeResult } from "./_shared.js";

/** D26-D34 + D51/D52: ingest corpus into Chroma (cosine), incremental + dead-letter + spans. */
async function main(): Promise<void> {
  const positional = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const files = positional.length > 0 ? positional : await defaultCorpusFiles();
  const tenantId = flagArg("tenant") ?? "default";
  const corpusVersion = flagArg("corpus-version") ?? "v1";

  await chromaHeartbeat();
  if (process.argv.includes("--fresh")) {
    await deleteCollectionByName(env.COLLECTION_NAME);
    process.stderr.write(`Deleted existing collection ${env.COLLECTION_NAME} (--fresh)\n`);
  }
  const collection = await ensureCollection(env.COLLECTION_NAME, "cosine");
  process.stderr.write(`Collection ${collection.name} (${collection.id}) space=cosine\n`);

  const cache = embeddingCache();
  await cache.load();
  const trace = new TraceRecorder();
  const report = await ingestFiles(files, { tenantId, corpusVersion, cache, trace });

  for (const f of report.files) {
    process.stdout.write(`OK   ${f.path} docs=${f.documents} chunks=${f.chunks}\n`);
  }
  for (const d of report.deadLetter) {
    process.stderr.write(`DEAD ${d.path}: ${d.error}\n`);
  }
  process.stdout.write(
    `Total chunks=${report.totalChunks} embedded=${report.embeddingStats.embedded} cacheHits=${report.embeddingStats.cacheHits} embedCalls=${report.embeddingStats.embedCalls} deadLetter=${report.deadLetter.length}\n`,
  );

  const lines = [
    "# Ingest report",
    "",
    `- Collection: \`${env.COLLECTION_NAME}\` (cosine) · tenant: \`${tenantId}\` · corpusVersion: \`${corpusVersion}\``,
    `- Total chunks: **${report.totalChunks}** (avg ${report.chunkStats.avgTokens} tokens, min ${report.chunkStats.minTokens}, max ${report.chunkStats.maxTokens})`,
    `- Embeddings: ${report.embeddingStats.embedded} embedded in ${report.embeddingStats.embedCalls} calls, ${report.embeddingStats.cacheHits} cache hits`,
    `- Dead-letter files: **${report.deadLetter.length}**`,
    "",
    "| File | Documents | Chunks |",
    "|------|-----------|--------|",
    ...report.files.map((f) => `| ${f.path} | ${f.documents} | ${f.chunks} |`),
    "",
  ];
  if (report.deadLetter.length > 0) {
    lines.push("## Dead letter", "", "| File | Error |", "|------|-------|");
    for (const d of report.deadLetter) lines.push(`| ${d.path} | ${d.error} |`);
    lines.push("");
  }
  await writeResult("ingest-report.md", lines.join("\n"));
  await writeResult("ingest-spans.json", JSON.stringify(trace.spans, null, 2));
  if (report.deadLetter.length > 0) {
    await writeResult("dead-letter.jsonl", report.deadLetter.map((d) => JSON.stringify(d)).join("\n") + "\n");
  }
  process.stdout.write("Wrote results/ingest-report.md (+ spans/dead-letter)\n");
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});
