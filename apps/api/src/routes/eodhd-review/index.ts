import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import { reviewPrices } from "../../services/eodhd.ts";
import { selectedBody } from "../../route-schemas.ts";
export default async function routes(
  app: FastifyInstance,
  { db }: RouteOptions,
) {
  app.post(
    "/api/eodhd/review",
    { config: { financialReadOnly: true }, schema: { body: selectedBody } },
    async (request) => {
      const { date, ids } = request.body as { date: string; ids: string[] };
      return reviewPrices(db, date, ids);
    },
  );
}
