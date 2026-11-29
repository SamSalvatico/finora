import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { reviewPrices } from "../../../../../server/eodhd.ts";
import { selectedBody } from "../../../../../server/route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/eodhd/review", { schema: { body: selectedBody } }, async request => {
    const {date,ids} = request.body as {date:string;ids:string[]}; return reviewPrices(db,date,ids);
  });
}
