import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { saveBatch } from "../../../../../server/records.ts";
import type { BatchRequest } from "../../../../../shared/contracts.ts";
import { batchSchema } from "../../../../../server/route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/batches", { schema: { body: batchSchema } }, async (request, reply) => reply.code(201).send(saveBatch(db, request.body as BatchRequest)));
}
