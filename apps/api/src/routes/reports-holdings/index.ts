import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { reportQuery } from "../../../../../server/routes.ts";
import { holdingsAt } from "../../../../../server/reports.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/reports/holdings", async request => {
    const { params, filter } = reportQuery(request.url);
    return holdingsAt(db, params.get("date") || "", filter);
  });
}
