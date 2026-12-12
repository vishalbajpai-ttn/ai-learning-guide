import { describe, expect, it, vi } from "vitest";
import { createTools, SearchDocsArgs, ToolRegistry } from "../src/agent/tools.js";
import type { StoredChunk } from "../src/ingest/chroma.js";

const chunk: StoredChunk = {
  id: "handbook.md:refunds:0",
  document: "Customers may return items within 30 days of the purchase date.",
  metadata: { title: "Handbook", section: "Refunds" },
  distance: 0.2,
};

describe("tool registry (D56)", () => {
  it("rejects duplicate tool names", () => {
    const registry = createTools();
    expect(() =>
      registry.register({ name: "searchDocs", description: "dup", schema: SearchDocsArgs, execute: async () => "" }),
    ).toThrow(/Duplicate tool/);
  });

  it("exports JSON-schema tool definitions without $schema noise", () => {
    const schemas = createTools().schemas();
    const search = schemas.find((s) => s.function.name === "searchDocs");
    expect(search).toBeDefined();
    expect(search!.type).toBe("function");
    expect((search!.function.parameters as { type?: string }).type).toBe("object");
    expect((search!.function.parameters as Record<string, unknown>).$schema).toBeUndefined();
    expect(schemas.map((s) => s.function.name)).toEqual(
      expect.arrayContaining(["searchDocs", "getChunk", "listCollections", "createTicket"]),
    );
  });

  it("scopes schemas to a specialist subset when asked", () => {
    const names = createTools()
      .schemas(["searchDocs", "getChunk"])
      .map((s) => s.function.name);
    expect(names).toEqual(["searchDocs", "getChunk"]);
  });
});

describe("built-in tools (D59)", () => {
  it("searchDocs returns cited chunk lines and applies defaults", async () => {
    const searchFn = vi.fn(async () => [chunk]);
    const tools = createTools({ searchFn });
    const def = tools.get("searchDocs")!;
    const out = await def.execute(SearchDocsArgs.parse({ query: "refund window" }), {});
    expect(out).toContain("[handbook.md:refunds:0]");
    expect(out).toContain("30 days");
    expect(searchFn).toHaveBeenCalledWith("refund window", 5); // topK default
  });

  it("getChunk throws a readable error for a missing id (becomes an observation in the loop)", async () => {
    const tools = createTools({ getChunkFn: async () => null });
    const def = tools.get("getChunk")!;
    await expect(def.execute({ id: "nope:0" } as never, {})).rejects.toThrow(/Chunk not found: nope:0/);
  });

  it("createTicket is flagged approval-required and appends via the injected sink", async () => {
    const appendTicketFn = vi.fn(async () => "results/tickets.jsonl");
    const tools = createTools({ appendTicketFn });
    const def = tools.get("createTicket")!;
    expect(def.approval).toBe(true);
    const out = await def.execute({ title: "Login crash", body: "Users cannot sign in" } as never, {});
    expect(out).toContain("Ticket created");
    expect(appendTicketFn).toHaveBeenCalledWith({ title: "Login crash", body: "Users cannot sign in" });
  });

  it("rejects empty search queries at the schema level", () => {
    expect(SearchDocsArgs.safeParse({ query: "   " }).success).toBe(false);
    expect(SearchDocsArgs.safeParse({ query: "refund", topK: 99 }).success).toBe(false);
  });

  it("coerces string numbers for topK (measured model behaviour)", () => {
    const parsed = SearchDocsArgs.safeParse({ query: "refund", topK: "10" });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.topK).toBe(10);
  });
});

describe("ToolRegistry class", () => {
  it("starts empty and lists registered names in insertion order", () => {
    const registry = new ToolRegistry();
    expect(registry.names()).toEqual([]);
    expect(registry.get("missing")).toBeUndefined();
  });
});
