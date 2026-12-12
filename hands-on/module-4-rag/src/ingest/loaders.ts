import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import * as cheerio from "cheerio";
import { PDFParse } from "pdf-parse";
import type { LoadedDoc } from "../types.js";

/** D2: one loader per doc type. Each returns section-level docs with metadata. */

export type LoadOptions = {
  tenantId?: string;
  corpusVersion?: string;
  /** Stable label stored in metadata.source (defaults to the file path). */
  sourceLabel?: string;
};

function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function baseMetadata(
  path: string,
  docType: LoadedDoc["metadata"]["docType"],
  opts: LoadOptions,
  title: string,
  section: string,
): LoadedDoc["metadata"] {
  return {
    source: opts.sourceLabel ?? path,
    title,
    section,
    docType,
    tenantId: opts.tenantId ?? "default",
    corpusVersion: opts.corpusVersion ?? "v1",
  };
}

/** Markdown: split on ## headings; heading text becomes section metadata. */
export function parseMarkdownSections(raw: string): { title: string; sections: { heading: string; body: string }[] } {
  const text = normalizeText(raw);
  const titleMatch = text.match(/^#\s+(.+)$/m);
  const title = titleMatch?.[1]?.trim() ?? "Untitled";
  const rawParts = text.split(/^(?=#{1,3}\s+)/m);
  const sections: { heading: string; body: string }[] = [];
  for (const part of rawParts) {
    const headingMatch = part.match(/^#{1,3}\s+(.+)$/m);
    if (headingMatch) {
      const heading = headingMatch[1]!.trim();
      const newlineIdx = part.indexOf("\n");
      const body = normalizeText(newlineIdx >= 0 ? part.slice(newlineIdx + 1) : "");
      if (body) sections.push({ heading, body });
    } else {
      const body = normalizeText(part);
      // Intro before the first heading (often just the H1 title line).
      const withoutTitle = body.replace(/^#\s+.+$/m, "").trim();
      if (withoutTitle) sections.push({ heading: title, body: withoutTitle });
    }
  }
  return { title, sections };
}

export async function loadMarkdownFile(path: string, opts: LoadOptions = {}): Promise<LoadedDoc[]> {
  const raw = await readFile(path, "utf8");
  const { title, sections } = parseMarkdownSections(raw);
  return sections.map((s) => ({
    text: s.body,
    metadata: baseMetadata(path, "markdown", opts, title, s.heading),
  }));
}

/** HTML: strip nav/ads/cookie boilerplate, then split on h2/h3 headings. */
export function parseHtmlSections(raw: string): { title: string; sections: { heading: string; body: string }[] } {
  const $ = cheerio.load(raw);
  $("script, style, noscript, nav, header, footer, aside, form").remove();
  $("[class*='cookie'], [id*='cookie']").remove();

  const title = $("h1").first().text().trim() || $("title").first().text().trim() || "Untitled";
  const sections: { heading: string; body: string }[] = [];
  let current: { heading: string; lines: string[] } = { heading: title, lines: [] };

  const flush = () => {
    const body = current.lines.join("\n").trim();
    if (body) sections.push({ heading: current.heading, body });
    current = { heading: current.heading, lines: [] };
  };

  $("h1, h2, h3, p, li, pre").each((_, el) => {
    const tag = (el as { tagName?: string }).tagName?.toLowerCase();
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (!text) return;
    if (tag === "h2" || tag === "h3") {
      flush();
      current.heading = text;
    } else if (tag === "h1") {
      flush();
      current.heading = text;
    } else {
      current.lines.push(text);
    }
  });
  flush();
  return { title, sections };
}

export async function loadHtmlFile(path: string, opts: LoadOptions = {}): Promise<LoadedDoc[]> {
  const raw = await readFile(path, "utf8");
  const { title, sections } = parseHtmlSections(raw);
  return sections.map((s) => ({
    text: s.body,
    metadata: baseMetadata(path, "html", opts, title, s.heading),
  }));
}

/** PDF: text layer via pdf-parse v2; one LoadedDoc per page. */
export async function loadPdfFile(path: string, opts: LoadOptions = {}): Promise<LoadedDoc[]> {
  const buffer = await readFile(path);
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    const pages = result.pages ?? [];
    const fallbackTitle = basename(path, extname(path));
    return pages.map((page, i) => {
      const text = normalizeText(page.text ?? "");
      const firstLine = text.split("\n").find((l) => l.trim().length > 0)?.trim() ?? "";
      return {
        text,
        metadata: baseMetadata(
          path,
          "pdf",
          opts,
          i === 0 && firstLine ? firstLine.slice(0, 80) : fallbackTitle,
          i === 0 && firstLine ? firstLine.slice(0, 80) : `Page ${i + 1}`,
        ),
      };
    });
  } finally {
    await parser.destroy();
  }
}

/** Dispatch by extension. Unsupported types throw (ingest sends them to the dead-letter list). */
export async function loadDocument(path: string, opts: LoadOptions = {}): Promise<LoadedDoc[]> {
  const ext = extname(path).toLowerCase();
  if (ext === ".md" || ext === ".markdown") return loadMarkdownFile(path, opts);
  if (ext === ".html" || ext === ".htm") return loadHtmlFile(path, opts);
  if (ext === ".pdf") return loadPdfFile(path, opts);
  throw new Error(`Unsupported document type "${ext || "(none)"} for ${path}`);
}
