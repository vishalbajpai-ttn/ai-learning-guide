#!/usr/bin/env node
import { env } from "../src/config/env.js";
import { createAskServer } from "../src/api/server.js";

/** D13: POST /ask HTTP server (Appendix C shape). */
const server = createAskServer();
server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    process.stderr.write(`Port ${env.API_PORT} is already in use. Pick another port, e.g. API_PORT=3457 npm run server.\n`);
  } else {
    process.stderr.write(`${error.message}\n`);
  }
  process.exit(1);
});
server.listen(env.API_PORT, () => {
  process.stderr.write(`POST /ask listening on http://127.0.0.1:${env.API_PORT} (model=${env.CHAT_MODEL})\n`);
});
