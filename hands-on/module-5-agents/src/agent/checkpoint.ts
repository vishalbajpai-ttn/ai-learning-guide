import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ChatMessage } from "../llm/ollama.js";
import type { AgentTrace } from "./loop.js";

/**
 * Human-in-the-loop state (D58): everything needed to resume a paused agent —
 * full message history, the pending approved tool call, and the trace so far.
 * Persisted as JSON so a restart cannot lose or double-run a pending write.
 */
export type AgentCheckpoint = {
  question: string;
  messages: ChatMessage[];
  step: number;
  pending: { name: string; args: Record<string, unknown> };
  trace: AgentTrace;
};

export async function saveCheckpoint(path: string, checkpoint: AgentCheckpoint): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(checkpoint, null, 2));
}

export async function loadCheckpoint(path: string): Promise<AgentCheckpoint> {
  return JSON.parse(await readFile(path, "utf8")) as AgentCheckpoint;
}
