import { realpath } from "node:fs/promises";
import { basename, isAbsolute, relative, resolve, sep } from "node:path";

/**
 * D67: the security boundary of this server lives here, as pure/testable
 * helpers. The model-facing descriptions are NOT security controls — these
 * checks run on every tool call server-side:
 * - resolve the target with realpath (kills `..` and symlink escapes),
 * - require the resolved path to sit under an allowlisted root,
 * - refuse secret-looking filenames outright,
 * - redact secret-looking values from anything returned to the model.
 */

const SECRET_BASENAME_PREFIXES = [".env", "id_rsa", "id_ed25519", "id_ecdsa", "id_dsa"];
const SECRET_EXTENSIONS = [".pem", ".key", ".p12", ".pfx", ".keystore"];
const SECRET_NAME_PARTS = ["credential", "secret", "service-account", "service_account"];

export function isSecretPath(path: string): boolean {
  const name = basename(path).toLowerCase();
  if (SECRET_BASENAME_PREFIXES.some((p) => name.startsWith(p))) return true;
  if (SECRET_EXTENSIONS.some((ext) => name.endsWith(ext))) return true;
  if (SECRET_NAME_PARTS.some((part) => name.includes(part))) return true;
  return false;
}

/**
 * Resolve `target` (relative to cwd, or absolute) through realpath and
 * require it to be inside one of `roots` (also realpath'd). Throws a
 * readable error otherwise. The target must exist.
 */
export async function resolveAllowedPath(roots: string[], target: string): Promise<string> {
  const absolute = isAbsolute(target) ? target : resolve(process.cwd(), target);
  let realTarget: string;
  try {
    realTarget = await realpath(absolute);
  } catch {
    throw new Error(`Path not found: ${target}`);
  }
  for (const root of roots) {
    let realRoot: string;
    try {
      realRoot = await realpath(isAbsolute(root) ? root : resolve(process.cwd(), root));
    } catch {
      continue;
    }
    const rel = relative(realRoot, realTarget);
    if (rel === "" || (!rel.startsWith(`..${sep}`) && rel !== ".." && !isAbsolute(rel))) {
      return realTarget;
    }
  }
  throw new Error(`Path is outside the allowlisted roots: ${target}`);
}

/** Resolve allowlist roots to realpaths once (unresolvable roots are dropped with a warning by the caller). */
export async function resolveRoots(roots: string[]): Promise<string[]> {
  const resolved: string[] = [];
  for (const root of roots) {
    try {
      resolved.push(await realpath(isAbsolute(root) ? root : resolve(process.cwd(), root)));
    } catch {
      process.stderr.write(`[mcp] warning: allowlist root not found, ignoring: ${root}\n`);
    }
  }
  return resolved;
}

// Order matters: Bearer/sk- patterns first, or the generic key=value pattern
// would redact only the word "Bearer" and leak the token after it.
const SECRET_VALUE_PATTERNS: { pattern: RegExp; replacement: string }[] = [
  { pattern: /\bBearer\s+[A-Za-z0-9._-]+/gi, replacement: "Bearer [REDACTED]" },
  { pattern: /\bsk-[A-Za-z0-9_-]{8,}\b/g, replacement: "[REDACTED]" },
  {
    pattern: /\b(api[_-]?key|secret|token|password|passwd|authorization)\s*[:=]\s*[^\s,;\]]+/gi,
    replacement: "$1=[REDACTED]",
  },
];

/** Redact secret-looking values before text reaches the model, its chat log, or traces. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const { pattern, replacement } of SECRET_VALUE_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
