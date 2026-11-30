import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import {
  destinationConfiguration,
  createBackup,
  previewRestore,
  restoreBackup,
  backupStatus,
} from "@financial-life/data/node/backups";
import { DomainError } from "@financial-life/domain/contracts";
export default async function (app: FastifyInstance, { db }: RouteOptions) {
  app.post(
    "/api/backups/download",
    { config: { financialReadOnly: true } },
    async (r) =>
      createBackup(
        db,
        destinationConfiguration((r.body as any)?.configuration),
      ),
  );
}
