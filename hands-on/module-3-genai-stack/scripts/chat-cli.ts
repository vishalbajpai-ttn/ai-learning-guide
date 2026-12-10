#!/usr/bin/env node
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { streamChat } from "../src/llm/client.js";
import { mapToLlmError } from "../src/llm/errors.js";

const args = process.argv.slice(2);
const oneShot = args.join(" ").trim();

async function runTurn(
  prompt: string,
  abortSignal: AbortSignal,
): Promise<void> {
  process.stdout.write("\nassistant: ");
  await streamChat({
    messages: [{ role: "user", content: prompt }],
    abortSignal,
    onToken: (token) => {
      process.stdout.write(token);
    },
  });
  process.stdout.write("\n");
}

async function main(): Promise<void> {
  const controller = new AbortController();
  const onSigint = () => {
    if (!controller.signal.aborted) {
      process.stderr.write("\n(cancelled)\n");
      controller.abort();
    }
  };
  process.on("SIGINT", onSigint);

  try {
    if (oneShot) {
      await runTurn(oneShot, controller.signal);
      return;
    }

    const rl = readline.createInterface({ input, output });
    process.stderr.write(
      "Streaming chat (Ollama by default). Ctrl-C to cancel a reply. Empty line to exit.\n",
    );

    while (!controller.signal.aborted) {
      const line = await rl.question("\nyou: ");
      const prompt = line.trim();
      if (!prompt) break;
      await runTurn(prompt, controller.signal);
    }
    rl.close();
  } catch (error) {
    const mapped = mapToLlmError(error);
    if (mapped.code === "timeout" || mapped.message.toLowerCase().includes("abort")) {
      process.stderr.write("(request stopped)\n");
      return;
    }
    throw mapped;
  } finally {
    process.off("SIGINT", onSigint);
  }
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});