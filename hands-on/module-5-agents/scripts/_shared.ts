import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const rootDir = join(process.cwd());
export const resultsDir = join(rootDir, "results");

export async function writeResult(name: string, content: string): Promise<string> {
  await mkdir(resultsDir, { recursive: true });
  const path = join(resultsDir, name);
  await writeFile(path, content);
  return path;
}

export async function loadJsonl<T>(path: string): Promise<T[]> {
  const raw = await readFile(path, "utf8");
  return raw
    .split("\n")
    .filter((l) => l.trim().length > 0)
    .map((l) => JSON.parse(l) as T);
}

export function csvEscape(value: string): string {
  return `"${value.replaceAll('"', '""')}"`;
}
