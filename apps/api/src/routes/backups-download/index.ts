import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import { destinationConfiguration, createBackup, previewRestore, restoreBackup, backupStatus } from '../../../../../server/backups.ts';
import { DomainError } from '../../../../../shared/contracts.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/backups/download',async r=>createBackup(db,destinationConfiguration((r.body as any)?.configuration)));
}
