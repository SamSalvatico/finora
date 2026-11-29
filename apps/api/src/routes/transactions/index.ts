import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { collectionRoutes } from "../../../../../server/routes.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  collectionRoutes(app, db, "transactions");
}
