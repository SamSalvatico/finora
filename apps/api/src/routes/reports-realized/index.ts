import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { reportQuery } from "../../../../../server/routes.ts";
import { realizedProfitLoss } from "../../../../../server/reports.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/reports/realized", async request => {
    const { params, filter } = reportQuery(request.url);
    return realizedProfitLoss(db, params.get("from") || "", params.get("to") || "", filter);
  });
}
