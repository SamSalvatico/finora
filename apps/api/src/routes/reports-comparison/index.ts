import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { reportQuery } from "../../routes.ts";
import { comparePeriod } from "@financial-life/data/node/reports";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/reports/comparison", async request => {
    const { params, filter } = reportQuery(request.url);
    return comparePeriod(db, params.get("from") || "", params.get("to") || "", filter);
  });
}
