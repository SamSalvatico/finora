import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import type { TransactionInput } from "../../../../../shared/contracts.ts";
import { rowSchema, text } from "../../../../../server/route-schemas.ts";
import { previewTransactionCash } from "../../../../../server/records.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  const schema = rowSchema("transactions");
  app.post("/api/transactions/cash-preview", { schema: { body: { ...schema, properties: { ...schema.properties, transactionId: text } } } }, async request => previewTransactionCash(db, request.body as TransactionInput & { transactionId?: string }));
}
