import Fastify from "fastify";
import { createDesktopSync } from "./sync/desktop.ts";
import type { DesktopSync } from "./sync/desktop.ts";
import type { FastifyInstance } from "fastify";
import fastifyStatic from "@fastify/static";
import type Database from "better-sqlite3";
import autoload from "@fastify/autoload";
import { fileURLToPath } from "node:url";

type AppOptions = {
  db: Database.Database;
  sync?: DesktopSync;
  app?: FastifyInstance;
  uiDirectory?: string;
  allowedHosts?: string[];
  developmentOrigins?: string[];
};
export function createServer() {
  return Fastify({
    ajv: {
      customOptions: {
        coerceTypes: false,
        removeAdditional: false,
        allErrors: true,
      },
    },
  });
}
export function buildApp({
  db,
  sync = createDesktopSync(db),
  uiDirectory,
  allowedHosts = ["localhost", "127.0.0.1", "[::1]"],
  developmentOrigins = [],
  app = createServer(),
}: AppOptions) {
  const base = new URL("./", import.meta.url);
  app.register(autoload, {
    dir: fileURLToPath(new URL("plugins", base)),
    encapsulate: false,
    forceESM: true,
    options: { db, allowedHosts, developmentOrigins },
  });
  app.register(autoload, {
    dir: fileURLToPath(new URL("routes", base)),
    dirNameRoutePrefix: false,
    forceESM: true,
    options: { db, sync },
  });
  if (uiDirectory) app.register(fastifyStatic, { root: uiDirectory });
  return app;
}
