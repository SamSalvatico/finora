import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";

export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/eodhd/status", async () => ({ configured: !!process.env.EODHD_API_KEY }));
}
