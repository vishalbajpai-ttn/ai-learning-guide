import { env, stripTrailingSlash } from "../config/env.js";

/** Minimal Chroma v2 REST read client (same pattern as Modules 0 and 4). */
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

export async function listCollections(): Promise<{ id: string; name: string }[]> {
  const data = (await requestJson(`${dbPath}/collections`)) as { id: string; name: string }[];
  return data.map((c) => ({ id: c.id, name: c.name }));
}

export async function getCollectionId(name: string): Promise<string | undefined> {
  return (await listCollections()).find((c) => c.name === name)?.id;
}

export type StoredChunk = {
  id: string;
  document: string;
  metadata: Record<string, string>;
  distance: number | null;
};

/** Dense query; response arrays are nested ([[...]]), flattened here. */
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
  })) as {
    ids?: string[][];
    documents?: (string | null)[][];
    metadatas?: (Record<string, string> | null)[][];
    distances?: (number | null)[][];
  };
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

/** Fetch specific chunks by id; /get returns FLAT arrays. */
export async function getByIds(collectionId: string, ids: string[]): Promise<StoredChunk[]> {
  const data = (await requestJson(`${dbPath}/collections/${collectionId}/get`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids, include: ["documents", "metadatas"] }),
  })) as {
    ids?: string[];
    documents?: (string | null)[];
    metadatas?: (Record<string, string> | null)[];
  };
  const foundIds = data.ids ?? [];
  const documents = data.documents ?? [];
  const metadatas = data.metadatas ?? [];
  return foundIds.map((id, i) => ({
    id,
    document: documents[i] ?? "",
    metadata: metadatas[i] ?? {},
    distance: null,
  }));
}
