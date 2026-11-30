import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { reportQuery } from "../../routes.ts";
import { wealthSeries } from "@financial-life/data/node/reports";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/reports/wealth", async request => {
    const { params, filter } = reportQuery(request.url);
    return wealthSeries(db, params.get("from") || "", params.get("to") || "", filter);
  });
}
