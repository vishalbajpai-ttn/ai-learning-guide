import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseAllowList } from "../src/config/env.js";
import { isSecretPath, redactSecrets, resolveAllowedPath } from "../src/mcp/security.js";

describe("parseAllowList", () => {
  it("splits, trims, and drops empties", () => {
    expect(parseAllowList(" corpus_v1, other ,, x ")).toEqual(["corpus_v1", "other", "x"]);
    expect(parseAllowList("")).toEqual([]);
  });
});

describe("isSecretPath (D67)", () => {
  it("flags secret-looking names", () => {
    for (const p of [".env", "fixtures/.env.example", "keys/server.pem", "dir/id_rsa", "app/my-secret-notes.md", "cert.key"]) {
      expect(isSecretPath(p), p).toBe(true);
    }
  });

  it("allows ordinary files", () => {
    for (const p of ["fixtures/sample.md", "notes/research.md", "src/index.ts"]) {
      expect(isSecretPath(p), p).toBe(false);
    }
  });
});

describe("redactSecrets (D67)", () => {
  it("redacts key=value secrets and bearer tokens without leaking remainders", () => {
    const line = "API_KEY=supersecretvalue token: abc123 Authorization: Bearer eyJtokenvalue";
    const out = redactSecrets(line);
    expect(out).not.toContain("supersecretvalue");
    expect(out).not.toContain("abc123");
    expect(out).not.toContain("eyJtokenvalue");
    expect(out).toContain("[REDACTED]");
  });
});

describe("resolveAllowedPath (D67)", () => {
  it("resolves inside paths and rejects escapes, symlinks, and missing files", async () => {
    const base = await mkdtemp(join(tmpdir(), "mcp-sec-"));
    const root = join(base, "root");
    const outside = join(base, "outside");
    await mkdir(root, { recursive: true });
    await mkdir(outside, { recursive: true });
    await writeFile(join(root, "ok.md"), "hello", "utf8");
    await writeFile(join(outside, "secret.md"), "outside", "utf8");
    await symlink(join(outside, "secret.md"), join(root, "link.md"));

    await expect(resolveAllowedPath([root], join(root, "ok.md"))).resolves.toContain("ok.md");
    await expect(resolveAllowedPath([root], join(outside, "secret.md"))).rejects.toThrow(/outside the allowlisted roots/);
    await expect(resolveAllowedPath([root], join(root, "..", "outside", "secret.md"))).rejects.toThrow(
      /outside the allowlisted roots/,
    );
    await expect(resolveAllowedPath([root], join(root, "link.md"))).rejects.toThrow(/outside the allowlisted roots/);
    await expect(resolveAllowedPath([root], join(root, "missing.md"))).rejects.toThrow(/not found/);
  });
});
