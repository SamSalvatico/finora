import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { reorder } from "../../../../../server/records.ts";
import { text, day } from "../../../../../server/route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.put(
    "/api/transactions/order",
    {
      schema: {
        body: {
          type: "object",
          properties: {
            accountId: text,
            instrumentId: text,
            date: day,
            transactionIds: { type: "array", items: text },
          },
          required: ["accountId", "instrumentId", "date", "transactionIds"],
          additionalProperties: false,
        },
      },
    },
    async (request) =>
      reorder(db, request.body as Parameters<typeof reorder>[1]),
  );
}
