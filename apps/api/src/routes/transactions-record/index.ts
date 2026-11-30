import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { mutationRoutes } from "../../routes.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  mutationRoutes(app, db, "transactions");
}
