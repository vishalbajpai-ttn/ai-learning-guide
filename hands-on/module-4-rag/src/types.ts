/** Shared RAG types (D1-D13 pipeline data shapes). */

export type DocType = "markdown" | "html" | "pdf";

/** One loaded source document (or one heading section of it). */
export type LoadedDoc = {
  text: string;
  metadata: {
    source: string;
    title: string;
    section: string;
    docType: DocType;
    tenantId: string;
    corpusVersion: string;
  };
};

/** A chunk ready to embed/upsert. `id` is stable: `source:startOffset`. */
export type Chunk = {
  id: string;
  text: string;
  startOffset: number;
  chunkIndex: number;
  metadata: LoadedDoc["metadata"] & { startOffset: string; chunkIndex: string };
};

/** A retrieved chunk with its vector distance from the query. */
export type RetrievedChunk = {
  id: string;
  text: string;
  distance: number | null;
  metadata: Record<string, string>;
};

/** Appendix-C shaped source exposed by POST /ask. */
export type AskSource = {
  id: string;
  snippet: string;
  metadata: Record<string, string>;
};

export type AskResult = {
  answer: string;
  sources: AskSource[];
  model: string;
  latencyMs: number;
  refused: boolean;
  unknownCitations: string[];
};

export type EvalQuestion = {
  id: string;
  set?: "seed" | "full";
  kind: "fact" | "multi-hop" | "negative" | "citation" | "comparison";
  question: string;
  answer: string;
  sourceFile?: string;
  /** Verbatim substring that must appear in a retrieved chunk (answerable items). */
  expectedSnippet?: string;
  expectRefusal?: boolean;
};
