import { basename } from "node:path";
import type { Chunk, LoadedDoc } from "../types.js";

/**
 * D3: chunking strategies. Sizes are estimated tokens (chars/4 — a documented
 * approximation; log real counts from the provider when you have them).
 * Chunk ids are stable: `source:sectionSlug:startOffset`, so re-ingesting the
 * same file upserts the same rows instead of duplicating them (D5).
 */

export function estimateTokens(text: string): number {
  return text.length === 0 ? 0 : Math.max(1, Math.ceil(text.length / 4));
}

export type RawChunk = { text: string; startOffset: number };

function trimWithOffset(slice: string, sliceStart: number): RawChunk {
  const leading = slice.length - slice.trimStart().length;
  return { text: slice.trim(), startOffset: sliceStart + leading };
}

/** Fixed-size windows with character overlap. Simple baseline; cuts mid-sentence. */
export function chunkFixed(text: string, maxTokens = 512, overlapTokens = 64): RawChunk[] {
  if (overlapTokens >= maxTokens) throw new Error("overlapTokens must be smaller than maxTokens");
  const windowChars = Math.max(1, maxTokens * 4);
  const stepChars = Math.max(1, windowChars - overlapTokens * 4);
  const chunks: RawChunk[] = [];
  for (let start = 0; start < text.length; start += stepChars) {
    const slice = text.slice(start, start + windowChars);
    const trimmed = trimWithOffset(slice, start);
    if (trimmed.text) chunks.push(trimmed);
    if (start + windowChars >= text.length) break;
  }
  return chunks;
}

function splitSentences(paragraph: string): string[] {
  const matches = paragraph.match(/[^.!?]+[.!?]*\s*/g) ?? [paragraph];
  return matches.map((s) => s.trim()).filter((s) => s.length > 0);
}

function hardSplit(text: string, maxTokens: number, baseOffset: number): RawChunk[] {
  const windowChars = Math.max(1, maxTokens * 4);
  const out: RawChunk[] = [];
  for (let start = 0; start < text.length; start += windowChars) {
    const trimmed = trimWithOffset(text.slice(start, start + windowChars), baseOffset + start);
    if (trimmed.text) out.push(trimmed);
  }
  return out;
}

/** Recursive: pack paragraphs, then sentences, then hard-split as last resort. */
export function chunkRecursive(text: string, maxTokens = 512): RawChunk[] {
  // Collect pieces (whole paragraphs, or sentences of oversize paragraphs)
  // in document order, then pack them into <= maxTokens chunks in one pass.
  const pieces: { text: string; offset: number }[] = [];
  const paragraphs = text.split(/\n\n+/);
  let offset = 0;

  for (const paragraph of paragraphs) {
    const paraStart = text.indexOf(paragraph, offset);
    const start = paraStart < 0 ? offset : paraStart;
    offset = start + paragraph.length;
    const trimmedPara = paragraph.trim();
    if (!trimmedPara) continue;
    const trimmedOffset = start + (paragraph.length - paragraph.trimStart().length);
    if (estimateTokens(trimmedPara) <= maxTokens) {
      pieces.push({ text: trimmedPara, offset: trimmedOffset });
    } else {
      let cursor = trimmedOffset;
      for (const sentence of splitSentences(trimmedPara)) {
        const at = text.indexOf(sentence, cursor);
        const pieceOffset = at < 0 ? cursor : at;
        cursor = pieceOffset + sentence.length;
        pieces.push({ text: sentence, offset: pieceOffset });
      }
    }
  }

  const chunks: RawChunk[] = [];
  let buffer: string[] = [];
  let bufferStart = 0;
  let bufferTokens = 0;
  const flush = () => {
    const joined = buffer.join("\n\n").trim();
    if (joined) chunks.push({ text: joined, startOffset: bufferStart });
    buffer = [];
    bufferTokens = 0;
  };

  for (const piece of pieces) {
    const pieceTokens = estimateTokens(piece.text);
    if (pieceTokens > maxTokens) {
      flush();
      chunks.push(...hardSplit(piece.text, maxTokens, piece.offset));
      continue;
    }
    if (buffer.length > 0 && bufferTokens + pieceTokens > maxTokens) flush();
    if (buffer.length === 0) bufferStart = piece.offset;
    buffer.push(piece.text);
    bufferTokens += pieceTokens;
  }
  flush();
  return chunks;
}

export type ChunkStrategy = "fixed" | "recursive";

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}

/** Chunk loaded docs into embed-ready chunks with stable ids (D3 + D5). */
export function chunkLoadedDocs(
  docs: LoadedDoc[],
  strategy: ChunkStrategy = "recursive",
  maxTokens = 512,
): Chunk[] {
  const chunks: Chunk[] = [];
  for (const doc of docs) {
    const raw = strategy === "fixed" ? chunkFixed(doc.text, maxTokens) : chunkRecursive(doc.text, maxTokens);
    // Short doc_id form ([doc_id:chunk] citations): basename keeps ids copyable
    // by the model; full provenance path stays in metadata.source.
    const docId = basename(doc.metadata.source);
    raw.forEach((rc, i) => {
      chunks.push({
        id: `${docId}:${slug(doc.metadata.section)}:${rc.startOffset}`,
        text: rc.text,
        startOffset: rc.startOffset,
        chunkIndex: i,
        metadata: {
          ...doc.metadata,
          startOffset: String(rc.startOffset),
          chunkIndex: String(i),
        },
      });
    });
  }
  return chunks;
}

export type ChunkStats = { count: number; avgTokens: number; maxTokens: number; minTokens: number };

export function chunkStats(chunks: Chunk[]): ChunkStats {
  if (chunks.length === 0) return { count: 0, avgTokens: 0, maxTokens: 0, minTokens: 0 };
  const sizes = chunks.map((c) => estimateTokens(c.text));
  return {
    count: chunks.length,
    avgTokens: Math.round(sizes.reduce((a, b) => a + b, 0) / sizes.length),
    maxTokens: Math.max(...sizes),
    minTokens: Math.min(...sizes),
  };
}
