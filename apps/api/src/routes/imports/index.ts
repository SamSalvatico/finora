import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { commitImport } from "../../../../../server/imports.ts";
import type { ImportCommitRequest } from "../../../../../shared/imports.ts";
import { importSchema } from "../../../../../server/route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/imports", { schema: { body: importSchema(true) } }, async (request, reply) => reply.code(201).send(commitImport(db, request.body as ImportCommitRequest)));
}
