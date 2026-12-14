import { readdir, readFile, stat } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import { z } from "zod";
import { isSecretPath, redactSecrets, resolveAllowedPath } from "./security.js";

/**
 * D66/D67: scoped repository tools. Reads and literal grep only, confined to
 * allowlisted roots after realpath resolution. Secret-looking files are
 * refused outright, secret-looking values are redacted from anything else,
 * and node_modules/.git/binary files are never searched.
 */
export const ReadFileArgs = z.object({
  path: z.string().trim().min(1).describe("File path, relative to the project or absolute, inside an allowlisted root"),
});
export const GrepArgs = z.object({
  pattern: z.string().trim().min(1).max(200).describe("Literal text to search for (not a regex)"),
  path: z.string().trim().min(1).optional().describe("Optional subdirectory inside an allowlisted root; default is each root"),
  maxResults: z.coerce.number().int().min(1).max(200).default(50),
});

const MAX_READ_BYTES = 64_000;
const MAX_GREP_FILE_BYTES = 1_000_000;
const SKIP_DIRS = new Set(["node_modules", ".git", ".cache", "results"]);
const SKIP_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".pdf", ".zip", ".gz", ".mp3", ".mp4", ".ico", ".woff", ".woff2", ".lock"]);

export type RepoTools = {
  roots: string[];
  readFile: (input: z.input<typeof ReadFileArgs>) => Promise<string>;
  grep: (input: z.input<typeof GrepArgs>) => Promise<string>;
};

async function* walk(dir: string): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      yield* walk(full);
    } else if (entry.isFile()) {
      if (isSecretPath(full)) continue;
      if (SKIP_EXTENSIONS.has(extname(entry.name).toLowerCase())) continue;
      yield full;
    }
  }
}

export function createRepoTools(roots: string[]): RepoTools {
  return {
    roots,

    async readFile(input) {
      const { path } = ReadFileArgs.parse(input);
      if (isSecretPath(path)) {
        throw new Error(`Refusing to read a secret-looking file: ${path}`);
      }
      const resolved = await resolveAllowedPath(roots, path);
      if (isSecretPath(resolved)) {
        throw new Error(`Refusing to read a secret-looking file: ${path}`);
      }
      const info = await stat(resolved);
      if (!info.isFile()) throw new Error(`Not a file: ${path}`);
      const raw = await readFile(resolved, "utf8");
      const truncated = raw.length > MAX_READ_BYTES;
      const text = truncated ? raw.slice(0, MAX_READ_BYTES) : raw;
      return redactSecrets(text) + (truncated ? `\n...[truncated at ${MAX_READ_BYTES} chars]` : "");
    },

    async grep(input) {
      const { pattern, path, maxResults } = GrepArgs.parse(input);
      const searchRoots: string[] = [];
      if (path !== undefined) {
        if (isSecretPath(path)) throw new Error(`Refusing to search inside a secret-looking path: ${path}`);
        searchRoots.push(await resolveAllowedPath(roots, path));
      } else {
        searchRoots.push(...roots);
      }
      const needle = pattern.toLowerCase();
      const lines: string[] = [];
      for (const root of searchRoots) {
        const rootInfo = await stat(root);
        const files = rootInfo.isDirectory() ? walk(root) : [root];
        for await (const file of files) {
          if (lines.length >= maxResults) break;
          const info = await stat(file);
          if (info.size > MAX_GREP_FILE_BYTES) continue;
          const text = await readFile(file, "utf8").catch(() => "");
          text.split("\n").forEach((line, idx) => {
            if (lines.length < maxResults && line.toLowerCase().includes(needle)) {
              lines.push(`${relative(process.cwd(), file)}:${idx + 1}: ${redactSecrets(line.trim())}`);
            }
          });
        }
        if (lines.length >= maxResults) break;
      }
      return lines.length ? lines.join("\n") : `No matches for "${pattern}".`;
    },
  };
}
