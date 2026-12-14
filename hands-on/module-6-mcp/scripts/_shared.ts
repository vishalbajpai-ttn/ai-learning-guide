import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const resultsDir = join(process.cwd(), "results");

export async function writeResult(name: string, content: string): Promise<string> {
  await mkdir(resultsDir, { recursive: true });
  const path = join(resultsDir, name);
  await writeFile(path, content);
  return path;
}
