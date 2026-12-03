import type { FastifyInstance } from "fastify";
import { instrumentReport } from "@financial-life/data/node/reports";
import { reportQuery, type RouteOptions } from "../../routes.ts";

export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get<{ Params: { instrumentId: string } }>("/api/reports/instruments/:instrumentId", {
    schema: {
      params: { type: "object", required: ["instrumentId"], properties: { instrumentId: { type: "string", minLength: 1 } } },
      querystring: { type: "object", properties: { history: { type: "string", enum: ["true", "false"] } } },
    },
  }, async request => {
    const { params, filter } = reportQuery(request.url);
    const from = params.get("history") === "true" ? null : params.get("from") ?? "";
    return instrumentReport(db, request.params.instrumentId, filter.accountIds ?? [], from, params.get("to") ?? "");
  });
}
