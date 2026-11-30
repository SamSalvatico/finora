import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { collectionRoutes } from "../../routes.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  collectionRoutes(app, db, "transactions");
}
