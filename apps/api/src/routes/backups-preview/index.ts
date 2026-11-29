import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import { destinationConfiguration, createBackup, previewRestore, restoreBackup, backupStatus } from '../../../../../server/backups.ts';
import { DomainError } from '../../../../../shared/contracts.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/backups/preview',{bodyLimit:64*1024*1024},async r=>{const b=r.body as any;return previewRestore(db,b?.backup,destinationConfiguration(b?.configuration));});
}
