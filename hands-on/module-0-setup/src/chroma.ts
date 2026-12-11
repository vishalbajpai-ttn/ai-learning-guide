import { env, stripTrailingSlash } from "./config/env.js";

const base = stripTrailingSlash(env.CHROMA_URL);
const dbPath = `/api/v2/tenants/${env.CHROMA_TENANT}/databases/${env.CHROMA_DATABASE}`;

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      signal: AbortSignal.timeout(60_000),
    });
  } catch (cause) {
    throw new Error(
      `Cannot reach Chroma at ${base} (${path}). Is Docker up (docker compose up -d)? Cause: ${String(cause)}`,
      { cause },
    );
  }
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Chroma ${init?.method ?? "GET"} ${path} -> ${response.status}: ${body}`);
  }
  return response.json();
}

export async function chromaHeartbeat(): Promise<unknown> {
  return requestJson("/api/v2/heartbeat");
}

type CollectionSummary = { id: string; name: string };

export async function listCollections(): Promise<CollectionSummary[]> {
  const data = (await requestJson(`${dbPath}/collections`)) as CollectionSummary[];
  return data.map((c) => ({ id: c.id, name: c.name }));
}

/** Get collection by name, creating it with cosine space if missing (D03). */
export async function ensureCollection(name: string): Promise<CollectionSummary> {
  const existing = (await listCollections()).find((c) => c.name === name);
  if (existing) return existing;

  try {
    const created = (await requestJson(`${dbPath}/collections`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        configuration: { hnsw: { space: "cosine" } },
      }),
    })) as CollectionSummary;
    return { id: created.id, name: created.name };
  } catch (error) {
    // Race / already created elsewhere: re-list once.
    const again = (await listCollections()).find((c) => c.name === name);
    if (again) return again;
    throw error;
  }
}

export type UpsertInput = {
  ids: string[];
  documents: string[];
  embeddings: number[][];
  metadatas: Record<string, string>[];
};

export async function upsert(collectionId: string, input: UpsertInput): Promise<void> {
  await requestJson(`${dbPath}/collections/${collectionId}/upsert`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
}

export type QueryHit = { id: string; document: string; distance: number | null };

/** Flatten Chroma's nested query response `[[...]]` into a flat hit list. */
export function flattenQueryResponse(data: unknown): QueryHit[] {
  const d = data as {
    ids?: string[][];
    documents?: (string | null)[][];
    distances?: (number | null)[][];
  };
  const ids = d.ids?.[0] ?? [];
  const documents = d.documents?.[0] ?? [];
  const distances = d.distances?.[0] ?? [];
  return ids.map((id, i) => ({
    id,
    document: documents[i] ?? "",
    distance: distances[i] ?? null,
  }));
}

export async function queryTop(
  collectionId: string,
  embedding: number[],
  nResults: number,
): Promise<QueryHit[]> {
  const data = await requestJson(`${dbPath}/collections/${collectionId}/query`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query_embeddings: [embedding],
      n_results: nResults,
      include: ["documents", "metadatas", "distances"],
    }),
  });
  return flattenQueryResponse(data);
}