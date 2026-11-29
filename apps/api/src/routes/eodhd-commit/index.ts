import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../../../../server/routes.ts";
import { commitPrices } from "../../../../../server/eodhd.ts";
import { selectedBody, text } from "../../../../../server/route-schemas.ts";
export default async function routes(app: FastifyInstance, { db }: RouteOptions) {
  app.post("/api/eodhd/commit", { schema: { body: { ...selectedBody, properties: { ...selectedBody.properties, token:text, saveId:text }, required: ["date","ids","token","saveId"] } } }, async request => {
    const {date,ids,token,saveId} = request.body as {date:string;ids:string[];token:string;saveId:string}; return commitPrices(db,date,ids,token,saveId);
  });
}
