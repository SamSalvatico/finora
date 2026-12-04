import type { FastifyInstance } from "fastify";
import type { SaleTaxRateChanges } from "@financial-life/domain/sale-tax";
import { legacySaleTaxAssetTypes, saleTaxRates, updateSaleTaxRates } from "@financial-life/data/portable/sale-tax";
import { optionalSaleTaxRate } from "../../route-schemas.ts";
import type { RouteOptions } from "../../routes.ts";

export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/sale-tax-rates", async () => saleTaxRates(db));
  app.patch<{ Body: SaleTaxRateChanges }>("/api/sale-tax-rates", {
    schema: { body: {
      type: "object",
      additionalProperties: false,
      properties: Object.fromEntries(legacySaleTaxAssetTypes.map(assetType => [assetType, optionalSaleTaxRate])),
    } },
  }, async request => updateSaleTaxRates(db, request.body));
}
