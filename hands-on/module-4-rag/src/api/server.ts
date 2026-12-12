import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { z } from "zod";
import { askQuestion, type AskOptions } from "../rag/generate.js";
import type { AskResult } from "../types.js";

/** D13: POST /ask matching curriculum Appendix C. Node built-in HTTP, no framework dep. */
export const AskRequestSchema = z.object({
  question: z.string().trim().min(1),
  topK: z.number().int().min(1).max(20).optional(),
  tenantId: z.string().min(1).optional(),
  filter: z.record(z.string(), z.string()).optional(),
});

export type AskFn = (question: string, opts: AskOptions) => Promise<AskResult>;

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

const MAX_BODY_BYTES = 1_000_000;

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    total += (chunk as Buffer).length;
    if (total > MAX_BODY_BYTES) {
      throw Object.assign(new Error("request body too large"), { status: 413 });
    }
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

export function createAskServer(askFn: AskFn = askQuestion): Server {
  return createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/health") {
        sendJson(res, 200, { ok: true });
        return;
      }
      if (req.method !== "POST" || req.url !== "/ask") {
        sendJson(res, 404, { error: "not found" });
        return;
      }
      const parsed = AskRequestSchema.safeParse(await readJsonBody(req));
      if (!parsed.success) {
        sendJson(res, 400, {
          error: "invalid request",
          issues: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
        });
        return;
      }
      const { question, topK, tenantId, filter } = parsed.data;
      const result = await askFn(question, {
        topK,
        // Accept both spellings; stored metadata key is `tenantId`.
        tenantId: tenantId ?? filter?.tenantId ?? filter?.tenant_id,
      });
      sendJson(res, 200, {
        answer: result.answer,
        sources: result.sources,
        model: result.model,
        latencyMs: result.latencyMs,
        refused: result.refused,
      });
    } catch (error) {
      const status = (error as { status?: number })?.status ?? 500;
      sendJson(res, status, { error: error instanceof Error ? error.message : String(error) });
    }
  });
}
