#!/usr/bin/env node
import { chromaHeartbeat, listCollections } from "../src/chroma.js";
import { env } from "../src/config/env.js";
import { chatOnce, hasModel, listModelNames } from "../src/ollama.js";

let failures = 0;

function pass(label: string, detail = ""): void {
  process.stdout.write(`PASS  ${label}${detail ? ` — ${detail}` : ""}\n`);
}

function fail(label: string, detail = ""): void {
  failures++;
  process.stderr.write(`FAIL  ${label}${detail ? ` — ${detail}` : ""}\n`);
}

async function main(): Promise<void> {
  // D02 (project itself) + runtime floor. Curriculum targets Node LTS 24+;
  // 22 LTS also runs this lab — warn, don't fail.
  const major = Number(process.versions.node.split(".")[0]);
  if (major >= 22) {
    pass(`Node ${process.version}`, major >= 24 ? "LTS 24+" : "22 LTS (24+ preferred)");
  } else {
    fail(`Node ${process.version}`, "need Node >= 22");
  }

  // D01: Ollama models present.
  try {
    const models = await listModelNames();
    for (const wanted of [env.CHAT_MODEL, env.EMBED_MODEL]) {
      if (hasModel(models, wanted)) {
        pass(`Ollama model ${wanted}`, `installed (of ${models.join(", ")})`);
      } else {
        fail(`Ollama model ${wanted}`, `run: ollama pull ${wanted}`);
      }
    }
    const reply = (await chatOnce("Reply with exactly: ok")).trim();
    if (reply.toLowerCase().includes("ok")) {
      pass("Ollama chat ping", reply.slice(0, 40));
    } else {
      fail("Ollama chat ping", `unexpected reply: ${reply.slice(0, 80)}`);
    }
  } catch (error) {
    fail("Ollama", error instanceof Error ? error.message : String(error));
  }

  // D03: Chroma heartbeat + collection inventory.
  try {
    await chromaHeartbeat();
    pass("Chroma heartbeat", env.CHROMA_URL);
    const collections = await listCollections();
    const names = collections.map((c) => c.name);
    if (names.includes(env.COLLECTION_NAME)) {
      pass(`Collection ${env.COLLECTION_NAME} exists`, names.join(", "));
    } else {
      process.stdout.write(
        `NOTE  Collection ${env.COLLECTION_NAME} not created yet — run: npm run hello:embed\n`,
      );
    }
  } catch (error) {
    fail(
      "Chroma",
      `${error instanceof Error ? error.message : String(error)} (hint: cd hands-on/module-0-setup && docker compose up -d)`,
    );
  }

  process.stdout.write(failures === 0 ? "\nAll checks passed.\n" : `\n${failures} check(s) failed.\n`);
  if (failures > 0) process.exit(1);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});