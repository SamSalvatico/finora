import fastifyEnv from "@fastify/env";
import type { FastifyInstance } from "fastify";
import { fileURLToPath } from "node:url";

/** Load local configuration before opening the database or registering routes. */
export async function loadServerEnvironment(app: FastifyInstance, path = fileURLToPath(new URL(".env", import.meta.url))) {
  await app.register(fastifyEnv, {
    dotenv: { path },
    schema: {
      type: "object",
      properties: {
        PORT: { type: "string" },
        FINANCIAL_LIFE_DB: { type: "string" },
        FINANCIAL_LIFE_DEV: { type: "string" },
        EODHD_API_KEY: { type: "string" },
        EODHD_MIN_PRICE_DATE_GAP_DAYS: { type: "string" },
      },
    },
  });
  const values = app.getEnvs<Record<string, string | undefined>>();
  for (const [name, value] of Object.entries(values)) if (value !== undefined) process.env[name] = value;
}
