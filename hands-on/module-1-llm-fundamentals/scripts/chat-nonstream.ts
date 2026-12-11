#!/usr/bin/env node
import { completeViaOpenAiCompat } from "../src/llm/client.js";

/** D07/D08: non-streaming completion via /v1. Usage: npm run chat:nonstream -- "hi" */
const prompt = process.argv.slice(2).join(" ").trim() || "Say hi in one short sentence.";
const text = await completeViaOpenAiCompat([{ role: "user", content: prompt }]);
process.stdout.write(`${text.trim()}\n`);