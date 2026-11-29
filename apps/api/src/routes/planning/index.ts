import type { FastifyInstance } from "fastify";
import type Database from "better-sqlite3";
import { planningConfiguration, savePlanningConfiguration } from "../../../../../server/planning.ts";
import type { PlanningConfiguration } from "../../../../../shared/planning.ts";
import { exposureLabels } from "../../../../../shared/contracts.ts";

const amount = { type: "string", pattern: "^\\d+(?:\\.\\d{1,2})?$", maxLength: 1000 };
export default async function planningRoutes(app: FastifyInstance, { db }: { db: Database.Database }) {
  app.get("/api/planning", () => planningConfiguration(db));
  app.put<{ Body: PlanningConfiguration }>("/api/planning", { schema: { body: {
    type: "object", required: ["accountIds", "targets"], additionalProperties: false,
    properties: {
      accountIds: { type: "array", minItems: 1, uniqueItems: true, items: { type: "string", minLength: 1, maxLength: 1000 } },
      targets: { type: "object", additionalProperties: false, properties: Object.fromEntries(Object.keys(exposureLabels).map(exposure => [exposure, amount])) },
    },
  } } }, request => savePlanningConfiguration(db, request.body));
}
