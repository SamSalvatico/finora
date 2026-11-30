import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { saveBatch } from "@financial-life/data/node/records";
import type { BatchRequest } from "@financial-life/domain/contracts";
import { batchSchema } from "../../route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/batches", { schema: { body: batchSchema } }, async (request, reply) => reply.code(201).send(saveBatch(db, request.body as BatchRequest)));
}
