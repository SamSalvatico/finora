import { resolve } from "node:path";
import { buildApp, createServer } from "./app.ts";
import { openDatabase } from "@financial-life/data/node/db";
import { loadServerEnvironment } from "./env.ts";
import { repositoryRoot, defaultDatabasePath, uiDirectory } from './paths.ts';
const server = createServer();
await loadServerEnvironment(server);
const db = openDatabase(
  resolve(repositoryRoot, process.env.FINANCIAL_LIFE_DB || defaultDatabasePath),
);
const port = Number(process.env.PORT || 3000);
const app = buildApp({
  app: server,
  db,
  uiDirectory,
  allowedHosts: [`127.0.0.1:${port}`, `localhost:${port}`],
  developmentOrigins: process.env.FINANCIAL_LIFE_DEV
    ? ["http://127.0.0.1:5173", "http://localhost:5173"]
    : [],
});
await app.listen({ port, host: "127.0.0.1" });
console.log(`Financial Life: http://127.0.0.1:${port}`);
for (const signal of ["SIGINT", "SIGTERM"] as const)
  process.once(signal, async () => {
    await app.close();
    db.close();
    process.exit(0);
  });
