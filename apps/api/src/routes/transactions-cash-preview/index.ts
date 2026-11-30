import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import type { TransactionInput } from "@financial-life/domain/contracts";
import { rowSchema, text } from "../../route-schemas.ts";
import { previewTransactionCash } from "@financial-life/data/node/records";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  const schema = rowSchema("transactions");
  app.post("/api/transactions/cash-preview", { schema: { body: { ...schema, properties: { ...schema.properties, transactionId: text } } } }, async request => previewTransactionCash(db, request.body as TransactionInput & { transactionId?: string }));
}
