import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { mutationRoutes } from "../../../../../server/routes.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  mutationRoutes(app, db, "transactions");
}
