import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { validateBatch } from "@financial-life/data/node/records";
import type { BatchRequest } from "@financial-life/domain/contracts";
import { batchSchema } from "../../route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/batches/preview", { schema: { body: batchSchema } }, async (request, reply) => validateBatch(db, request.body as BatchRequest));
}
