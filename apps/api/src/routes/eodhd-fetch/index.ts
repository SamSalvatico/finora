import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { fetchPrices, eodhdProvider } from "../../../../../server/eodhd.ts";
import { selectedBody } from "../../../../../server/route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/eodhd/fetch", { schema: { body: selectedBody } }, async request => {
    const {date,ids} = request.body as {date:string;ids:string[]};
    const key = process.env.EODHD_API_KEY ?? "";
    const gap = Number(process.env.EODHD_MIN_PRICE_DATE_GAP_DAYS ?? "7");
    return fetchPrices(db,ids,date,gap,(ticker,exchange,day) => eodhdProvider(key,ticker,exchange,day));
  });
}
