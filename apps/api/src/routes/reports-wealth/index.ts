import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { reportQuery } from "../../../../../server/routes.ts";
import { wealthSeries } from "../../../../../server/reports.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/reports/wealth", async request => {
    const { params, filter } = reportQuery(request.url);
    return wealthSeries(db, params.get("from") || "", params.get("to") || "", filter);
  });
}
