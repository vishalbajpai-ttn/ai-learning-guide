import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { createRepoTools } from "../src/mcp/repoTools.js";

let root: string;
let outside: string;

beforeAll(async () => {
  const base = await mkdtemp(join(tmpdir(), "mcp-repo-"));
  root = join(base, "root");
  outside = join(base, "outside");
  await mkdir(join(root, "sub"), { recursive: true });
  await mkdir(join(root, "node_modules", "pkg"), { recursive: true });
  await mkdir(outside, { recursive: true });
  await writeFile(
    join(root, "good.md"),
    "Customers may return items within 30 days.\nAPI_KEY=supersecretvalue\n",
    "utf8",
  );
  await writeFile(join(root, "sub", "notes.md"), "The window is 30 days from purchase.", "utf8");
  await writeFile(join(root, "node_modules", "pkg", "bad.md"), "30 days in ignored deps", "utf8");
  await writeFile(join(root, ".env"), "TOKEN=fake-secret-token\n30 days in env file\n", "utf8");
  await writeFile(join(outside, "outside.md"), "outside 30 days", "utf8");
});

describe("repo tools (D66/D67)", () => {
  it("reads allowed files with secrets redacted", async () => {
    const tools = createRepoTools([root]);
    const out = await tools.readFile({ path: join(root, "good.md") });
    expect(out).toContain("30 days");
    expect(out).not.toContain("supersecretvalue");
    expect(out).toContain("[REDACTED]");
  });

  it("refuses secret files and paths outside the roots", async () => {
    const tools = createRepoTools([root]);
    await expect(tools.readFile({ path: join(root, ".env") })).rejects.toThrow(/secret|Refusing/);
    await expect(tools.readFile({ path: join(outside, "outside.md") })).rejects.toThrow(/outside the allowlisted roots/);
    await expect(tools.grep({ pattern: "30 days", path: "../outside" })).rejects.toThrow(/outside|not found/);
  });

  it("grep searches allowed roots, skipping node_modules and secret files", async () => {
    const tools = createRepoTools([root]);
    const out = await tools.grep({ pattern: "30 days" });
    expect(out).toContain("good.md");
    expect(out).toContain(join("sub", "notes.md"));
    expect(out).not.toContain("bad.md");
    expect(out).not.toContain("fake-secret-token");
    expect(out).not.toContain("outside 30 days");
  });
});
