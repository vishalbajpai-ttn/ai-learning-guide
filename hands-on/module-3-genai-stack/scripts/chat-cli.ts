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
  // One controller per turn: Ctrl-C cancels only the in-flight reply,
  // so interactive chat can continue with the next question.
  let active: AbortController | undefined;
  let rl: ReturnType<typeof readline.createInterface> | undefined;

  const onSigint = () => {
    if (active && !active.signal.aborted) {
      process.stderr.write("\n(cancelled)\n");
      active.abort();
    } else {
      rl?.close();
    }
  };
  process.on("SIGINT", onSigint);

  try {
    if (oneShot) {
      const controller = new AbortController();
      active = controller;
      await runTurn(oneShot, controller.signal);
      return;
    }

    rl = readline.createInterface({ input, output });
    process.stderr.write(
      "Streaming chat (Ollama by default). Ctrl-C to cancel a reply. Empty line to exit.\n",
    );

    for (;;) {
      let line: string;
      try {
        line = await rl.question("\nyou: ");
      } catch {
        break; // readline closed by Ctrl-C at the prompt
      }
      const prompt = line.trim();
      if (!prompt) break;

      const controller = new AbortController();
      active = controller;
      try {
        await runTurn(prompt, controller.signal);
      } catch (error) {
        const mapped = mapToLlmError(error);
        if (controller.signal.aborted) {
          process.stderr.write("(reply cancelled)\n");
          continue;
        }
        if (mapped.code === "timeout") {
          process.stderr.write("(request timed out)\n");
          continue;
        }
        throw mapped;
      } finally {
        active = undefined;
      }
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