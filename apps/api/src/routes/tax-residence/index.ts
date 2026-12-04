import type { FastifyInstance } from "fastify";
import { taxResidence, updateTaxResidence } from "@financial-life/data/portable/sale-tax";
import type { TaxResidence } from "@financial-life/domain/sale-tax";
import type { RouteOptions } from "../../routes.ts";

export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/tax-residence", async () => taxResidence(db));
  app.put<{ Body: TaxResidence }>("/api/tax-residence", {
    schema: { body: { type: "object", properties: { country: { enum: ["IT", null] } }, required: ["country"], additionalProperties: false } },
  }, async request => updateTaxResidence(db, request.body));
}
