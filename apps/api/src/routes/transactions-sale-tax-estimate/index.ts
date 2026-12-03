import type { FastifyInstance } from "fastify";
import { saleTaxEstimate } from "@financial-life/data/portable/sale-tax-estimate";
import { text } from "../../route-schemas.ts";
import type { RouteOptions } from "../../routes.ts";

export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get<{ Params: { id: string } }>("/api/transactions/:id/sale-tax-estimate", {
    schema: { params: { type: "object", required: ["id"], properties: { id: text } } },
  }, async request => saleTaxEstimate(db, request.params.id));
}
