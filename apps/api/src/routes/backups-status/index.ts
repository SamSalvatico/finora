import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import { createBackup, previewRestore, restoreBackup, backupStatus } from '../../../../../server/backups.ts';
import { DomainError } from '../../../../../shared/contracts.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.get('/api/backups/status',async r=>backupStatus(db,(r.query as {operationId?:string}).operationId));
}
