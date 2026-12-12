import { env, stripTrailingSlash } from "../config/env.js";

/**
 * Minimal Chroma v2 REST client (same pattern as Module 0).
 * Collections are created with an explicit HNSW space — Chroma's default is
 * squared L2, and this track uses cosine for text embeddings (D5).
 */
const base = stripTrailingSlash(env.CHROMA_URL);
const dbPath = `/api/v2/tenants/${env.CHROMA_TENANT}/databases/${env.CHROMA_DATABASE}`;

async function requestJson(path: string, init?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      signal: AbortSignal.timeout(120_000),
    });
  } catch (cause) {
    throw new Error(
      `Cannot reach Chroma at ${base} (${path}). Is Docker up? Cause: ${String(cause)}`,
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

export type CollectionInfo = { id: string; name: string };

export async function listCollections(): Promise<CollectionInfo[]> {
  const data = (await requestJson(`${dbPath}/collections`)) as CollectionInfo[];
  return data.map((c) => ({ id: c.id, name: c.name }));
}

export async function getCollectionId(name: string): Promise<string | undefined> {
  return (await listCollections()).find((c) => c.name === name)?.id;
}

/** Create collection with explicit distance space if missing (default cosine). */
export async function ensureCollection(
  name: string,
  space: "cosine" | "l2" | "ip" = "cosine",
): Promise<CollectionInfo> {
  const existing = (await listCollections()).find((c) => c.name === name);
  if (existing) return existing;
  try {
    const created = (await requestJson(`${dbPath}/collections`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, configuration: { hnsw: { space } } }),
    })) as CollectionInfo;
    return { id: created.id, name: created.name };
  } catch (error) {
    const again = (await listCollections()).find((c) => c.name === name);
    if (again) return again;
    throw error;
  }
}

export async function deleteCollectionByName(name: string): Promise<boolean> {
  if (!(await getCollectionId(name))) return false;
  // v2 delete takes the collection NAME in the path (verified against local server).
  await requestJson(`${dbPath}/collections/${encodeURIComponent(name)}`, { method: "DELETE" });
  return true;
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

export type StoredChunk = {
  id: string;
  document: string;
  metadata: Record<string, string>;
  distance: number | null;
};

type QueryResponseShape = {
  ids?: string[][];
  documents?: (string | null)[][];
  metadatas?: (Record<string, string> | null)[][];
  distances?: (number | null)[][];
};

function flatten(data: QueryResponseShape): StoredChunk[] {
  const ids = data.ids?.[0] ?? [];
  const documents = data.documents?.[0] ?? [];
  const metadatas = data.metadatas?.[0] ?? [];
  const distances = data.distances?.[0] ?? [];
  return ids.map((id, i) => ({
    id,
    document: documents[i] ?? "",
    metadata: metadatas[i] ?? {},
    distance: distances[i] ?? null,
  }));
}

export async function queryTop(
  collectionId: string,
  embedding: number[],
  nResults: number,
  where?: Record<string, string>,
): Promise<StoredChunk[]> {
  const data = (await requestJson(`${dbPath}/collections/${collectionId}/query`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      query_embeddings: [embedding],
      n_results: nResults,
      ...(where ? { where } : {}),
      include: ["documents", "metadatas", "distances"],
    }),
  })) as QueryResponseShape;
  return flatten(data);
}

/**
 * Fetch every chunk in a collection (BM25 index build, D9), paginating with
 * limit/offset so large collections are not silently truncated.
 * /get returns FLAT arrays, unlike nested query results.
 */
export async function getAllChunks(collectionId: string, pageSize = 1000): Promise<StoredChunk[]> {
  const all: StoredChunk[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const data = (await requestJson(`${dbPath}/collections/${collectionId}/get`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ limit: pageSize, offset, include: ["documents", "metadatas"] }),
    })) as {
      ids?: string[];
      documents?: (string | null)[];
      metadatas?: (Record<string, string> | null)[];
    };
    const ids = data.ids ?? [];
    const documents = data.documents ?? [];
    const metadatas = data.metadatas ?? [];
    ids.forEach((id, i) => {
      all.push({ id, document: documents[i] ?? "", metadata: metadatas[i] ?? {}, distance: null });
    });
    if (ids.length < pageSize) break;
  }
  return all;
}
