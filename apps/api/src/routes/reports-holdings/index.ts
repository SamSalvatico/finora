import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { reportQuery } from "../../routes.ts";
import { holdingsAt } from "@financial-life/data/node/reports";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/reports/holdings", async request => {
    const { params, filter } = reportQuery(request.url);
    return holdingsAt(db, params.get("date") || "", filter);
  });
}
