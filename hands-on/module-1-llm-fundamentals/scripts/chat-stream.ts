#!/usr/bin/env node
import { nativeChatStream } from "../src/llm/client.js";

/** D07: streaming completion via native /api/chat. Usage: npm run chat:stream -- "hi" */
const prompt = process.argv.slice(2).join(" ").trim() || "Say hi in one short sentence.";
for await (const token of nativeChatStream([{ role: "user", content: prompt }])) {
  process.stdout.write(token);
}
process.stdout.write("\n");