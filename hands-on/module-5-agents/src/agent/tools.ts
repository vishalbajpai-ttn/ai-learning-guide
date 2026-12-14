import { appendFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { z } from "zod";
import { env } from "../config/env.js";
import { getByIds, getCollectionId, listCollections, queryTop, type StoredChunk } from "../ingest/chroma.js";
import { embedQuery } from "../llm/ollama.js";
import type { ToolDef } from "../llm/ollama.js";

/**
 * D56/D59: tool registry. Every tool has a Zod argument schema (shown to the
 * model as JSON Schema, enforced before execution), a narrow contract, and —
 * for writes — an approval flag that pauses the loop (human-in-the-loop).
 * Reads are idempotent; the only write, createTicket, saves a local JSONL
 * record and always requires approval.
 */
export type ToolContext = { signal?: AbortSignal };

export type ToolDefinition = {
  name: string;
  description: string;
  schema: z.ZodTypeAny;
  approval?: boolean;
  execute: (args: unknown, ctx: ToolContext) => Promise<string>;
  /**
   * Deterministic final-answer renderer for write tools. When present, the
   * loop short-circuits after a successful execution and uses this as the
   * final answer — the model never paraphrases its own write result
   * (paraphrasing is where invented ids/URLs/tool names crept in, measured live).
   */
  confirm?: (args: unknown, result: string) => string;
};

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  register(def: ToolDefinition): this {
    if (this.tools.has(def.name)) throw new Error(`Duplicate tool: ${def.name}`);
    this.tools.set(def.name, def);
    return this;
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()];
  }

  names(): string[] {
    return [...this.tools.keys()];
  }

  /** OpenAI-style tool definitions for Ollama native tool calling. */
  schemas(onlyNames?: string[]): ToolDef[] {
    const selected = onlyNames ? this.list().filter((t) => onlyNames.includes(t.name)) : this.list();
    return selected.map((t) => {
      const parameters = z.toJSONSchema(t.schema) as Record<string, unknown>;
      delete parameters.$schema;
      return {
        type: "function",
        function: { name: t.name, description: t.description, parameters },
      };
    });
  }
}

export const SearchDocsArgs = z.object({
  query: z.string().trim().min(1).describe("Search query in natural language"),
  // Coerced: measured live, llama3.2 often emits "10" as a string via native
  // tool calling. Accepting "10" and validating the numeric range is safer
  // than failing the call on a type technicality.
  topK: z.coerce.number().int().min(1).max(10).default(5).describe("How many chunks to return (integer, default 5)"),
});
export const GetChunkArgs = z.object({
  id: z.string().trim().min(1).describe("Exact chunk id from a previous searchDocs result"),
});
export const ListCollectionsArgs = z.object({});
export const CreateTicketArgs = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
});

export type SearchFn = (query: string, topK: number) => Promise<StoredChunk[]>;
export type GetChunkFn = (id: string) => Promise<StoredChunk | null>;
export type ListCollectionsFn = () => Promise<string[]>;
export type AppendTicketFn = (ticket: { title: string; body: string }) => Promise<string>;

async function defaultSearch(query: string, topK: number): Promise<StoredChunk[]> {
  const collectionId = await getCollectionId(env.COLLECTION_NAME);
  if (!collectionId) throw new Error(`Collection ${env.COLLECTION_NAME} not found — run Module 4 ingest first`);
  return queryTop(collectionId, await embedQuery(query), topK);
}

async function defaultGetChunk(id: string): Promise<StoredChunk | null> {
  const collectionId = await getCollectionId(env.COLLECTION_NAME);
  if (!collectionId) throw new Error(`Collection ${env.COLLECTION_NAME} not found`);
  const [chunk] = await getByIds(collectionId, [id]);
  return chunk ?? null;
}

async function defaultListCollections(): Promise<string[]> {
  return (await listCollections()).map((c) => c.name);
}

async function defaultAppendTicket(ticket: { title: string; body: string }): Promise<string> {
  const path = join(process.cwd(), "results", "tickets.jsonl");
  await mkdir(dirname(path), { recursive: true });
  await appendFile(path, JSON.stringify({ at: new Date().toISOString(), ...ticket }) + "\n");
  return path;
}

export type ToolDeps = {
  searchFn?: SearchFn;
  getChunkFn?: GetChunkFn;
  listCollectionsFn?: ListCollectionsFn;
  appendTicketFn?: AppendTicketFn;
};

function snippet(text: string, max = 400): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}...` : flat;
}

export function createTools(deps: ToolDeps = {}): ToolRegistry {
  const search = deps.searchFn ?? defaultSearch;
  const getChunk = deps.getChunkFn ?? defaultGetChunk;
  const listCols = deps.listCollectionsFn ?? defaultListCollections;
  const appendTicket = deps.appendTicketFn ?? defaultAppendTicket;

  return new ToolRegistry()
    .register({
      name: "searchDocs",
      description:
        "Search the product documents (handbook, billing guide, policy) for passages relevant to the query. Use for any factual question about refunds, shipping, warranty, plans, billing, or policy. Returns cited chunks with ids like [handbook.md:refunds:0].",
      schema: SearchDocsArgs,
      execute: async (args) => {
        const { query, topK } = args as z.infer<typeof SearchDocsArgs>;
        const hits = await search(query, topK);
        if (hits.length === 0) return "No matching document chunks found.";
        return hits
          .map((h) => `[${h.id}] (${h.metadata.title ?? ""} - ${h.metadata.section ?? ""}) ${snippet(h.document)}`)
          .join("\n\n");
      },
    })
    .register({
      name: "getChunk",
      description: "Fetch one document chunk by its exact id (from a searchDocs result) and return its full text.",
      schema: GetChunkArgs,
      execute: async (args) => {
        const { id } = args as z.infer<typeof GetChunkArgs>;
        const chunk = await getChunk(id);
        if (!chunk) throw new Error(`Chunk not found: ${id}`);
        return `[${chunk.id}] (${chunk.metadata.title ?? ""} - ${chunk.metadata.section ?? ""})\n${chunk.document}`;
      },
    })
    .register({
      name: "listCollections",
      description: "List the vector-store collections that exist. Read-only; useful to check what knowledge is indexed.",
      schema: ListCollectionsArgs,
      execute: async () => {
        const names = await listCols();
        return names.length ? `Collections: ${names.join(", ")}` : "No collections exist.";
      },
    })
    .register({
      name: "createTicket",
      description:
        "Create a support ticket in the local ticket log. WRITE operation: always pauses for human approval before executing. Use only when the user explicitly asks to open/file a ticket.",
      schema: CreateTicketArgs,
      approval: true,
      execute: async (args) => {
        const { title, body } = args as z.infer<typeof CreateTicketArgs>;
        const path = await appendTicket({ title, body });
        return `Ticket created and saved to ${path}: "${title}"`;
      },
      // The execute() return value already is the exact user-facing
      // confirmation — the loop presents it verbatim, no model paraphrase.
      confirm: (_args, result) => result,
    });
}
