import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import { createBackup, previewRestore, restoreBackup, backupStatus } from '@financial-life/data/node/backups';
import { DomainError } from '@financial-life/domain/contracts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.get('/api/backups/status',async r=>backupStatus(db,(r.query as {operationId?:string}).operationId));
}
