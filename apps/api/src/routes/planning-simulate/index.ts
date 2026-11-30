import type { FastifyInstance } from "fastify";
import type Database from "better-sqlite3";
import { contributionPlan } from "@financial-life/data/node/planning";

export default async function planningSimulationRoutes(app: FastifyInstance, { db }: { db: Database.Database }) {
  app.post<{ Body: { date: string; contribution: string } }>("/api/planning/simulate", { schema: { body: {
    type: "object", required: ["date", "contribution"], additionalProperties: false,
    properties: { date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" }, contribution: { type: "string", pattern: "^\\d+(?:\\.\\d{1,2})?$", maxLength: 1000 } },
  } } }, request => contributionPlan(db, request.body.date, request.body.contribution));
}
