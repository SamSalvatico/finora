import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { previewImport } from "../../../../../server/imports.ts";
import type { ImportReviewRequest } from "../../../../../shared/imports.ts";
import { importSchema } from "../../../../../server/route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/imports/preview", { schema: { body: importSchema(false) } }, async (request, reply) => previewImport(db, request.body as ImportReviewRequest));
}
