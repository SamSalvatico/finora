import { resolve } from "node:path";
import { buildApp, createServer } from "./app.ts";
import { openDatabase } from "@financial-life/data/node/db";
import { loadServerEnvironment } from "./env.ts";
import { repositoryRoot, defaultDatabasePath, uiDirectory } from './paths.ts';
import {createAppAccess} from "./access.ts";
import {acquireDatasetOwnership} from "./dataset-ownership.ts";
const server = createServer();
await loadServerEnvironment(server);
const ownership=acquireDatasetOwnership(resolve(repositoryRoot, process.env.FINANCIAL_LIFE_DB || defaultDatabasePath));
const {databasePath}=ownership;
try {
const db = openDatabase(databasePath);
const access=createAppAccess({statePath:databasePath+".access/state.json"});
const port = Number(process.env.PORT || 3000);
const developmentOrigins=process.env.FINANCIAL_LIFE_DEV ? ["http://127.0.0.1:5173", "http://localhost:5173"] : [];
const allowedHosts = [`127.0.0.1:${port}`, `localhost:${port}`];
const app = buildApp({
  access,
  app: server,
  db,
  uiDirectory,
  allowedHosts,
  developmentOrigins,
});
let closing: Promise<void> | undefined;
function close() {
  return closing ??= (async () => {
    try { await app.close(); }
    finally { try { access.close();db.close(); } finally { ownership.close(); } }
  })();
}
function shutdown() {
  void close().then(() => process.exit(0), () => process.exit(1));
}
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, shutdown);
if (process.env.FINANCIAL_LIFE_LAUNCHER === "1") {
  // The launcher owns this pipe. Its unexpected exit must not leave a server behind.
  process.stdin.once("end", shutdown);
  process.stdin.once("error", shutdown);
  process.stdin.resume();
}
try {
  const address = await app.listen({ port, host: "127.0.0.1" });
  const actualPort=new URL(address).port;
  allowedHosts.splice(0,allowedHosts.length,`127.0.0.1:${actualPort}`,`localhost:${actualPort}`);
  if(!closing)access.startLocalControl(address,developmentOrigins);
  if (!closing) console.log(`Financial Life: ${address}`);
} catch (error) {
  await close();
  throw error;
}

} catch(error) {
  ownership.close();
  throw error;
}
