import {
  ensureCollection,
  queryTop,
  upsert,
  type QueryHit,
} from "./chroma.js";
import { env } from "./config/env.js";
import { embedText, embedTexts } from "./ollama.js";

export const HELLO_DOCS = [
  { id: "refund-window", text: "Customers may return items within 30 days of purchase." },
  { id: "refund-processing", text: "Approved refunds are paid back within 5 business days." },
  { id: "shipping-time", text: "Standard shipping takes 3 to 5 business days." },
] as const;

export const HELLO_QUERY = "How many days do I have to return an item?";
export const EXPECTED_TOP1 = "refund-window";

/** D04: embed 3 strings -> upsert to Chroma -> query returns expected top-1. */
export async function runHelloEmbed(): Promise<{
  collection: { id: string; name: string };
  hits: QueryHit[];
}> {
  const collection = await ensureCollection(env.COLLECTION_NAME);
  const embeddings = await embedTexts(HELLO_DOCS.map((d) => d.text));

  await upsert(collection.id, {
    ids: HELLO_DOCS.map((d) => d.id),
    documents: HELLO_DOCS.map((d) => d.text),
    embeddings,
    metadatas: HELLO_DOCS.map((d) => ({ source: "hello-fixture" })),
  });

  const queryEmbedding = await embedText(HELLO_QUERY);
  const hits = await queryTop(collection.id, queryEmbedding, HELLO_DOCS.length);
  return { collection, hits };
}