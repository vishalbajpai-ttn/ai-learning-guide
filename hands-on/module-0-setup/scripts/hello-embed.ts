#!/usr/bin/env node
import { EXPECTED_TOP1, HELLO_QUERY, runHelloEmbed } from "../src/hello.js";

async function main(): Promise<void> {
  const { collection, hits } = await runHelloEmbed();
  const top1 = hits[0];

  process.stdout.write(
    `${JSON.stringify({ collection, query: HELLO_QUERY, hits }, null, 2)}\n`,
  );

  if (!top1 || top1.id !== EXPECTED_TOP1) {
    process.stderr.write(
      `Expected top-1 "${EXPECTED_TOP1}", got "${top1?.id ?? "(none)"}".\n`,
    );
    process.exit(1);
  }
  process.stdout.write(`OK top-1 = ${top1.id} ("${top1.document}")\n`);
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : error}\n`);
  process.exit(1);
});