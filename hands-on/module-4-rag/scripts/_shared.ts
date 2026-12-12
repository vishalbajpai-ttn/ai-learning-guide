import { mkdir, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { EmbeddingCache } from "../src/ingest/embeddings.js";

export const rootDir = join(process.cwd());
export const corpusDir = join(rootDir, "fixtures", "corpus");
export const evalPath = join(rootDir, "eval", "questions.jsonl");
export const resultsDir = join(rootDir, "results");

export async function defaultCorpusFiles(): Promise<string[]> {
  const names = (await readdir(corpusDir)).filter((n) => /\.(md|html|pdf)$/i.test(n)).sort();
  return names.map((n) => join(corpusDir, n));
}

export function embeddingCache(): EmbeddingCache {
  return new EmbeddingCache(join(rootDir, ".cache", "embeddings.json"));
}

export async function writeResult(name: string, content: string): Promise<string> {
  await mkdir(resultsDir, { recursive: true });
  const path = join(resultsDir, name);
  await writeFile(path, content);
  return path;
}

export function flagArg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
}

export function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

export function questionArg(): string {
  return process.argv.slice(2).filter((a) => !a.startsWith("--")).join(" ").trim();
}
