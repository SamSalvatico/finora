import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import { destinationConfiguration, createBackup, previewRestore, restoreBackup, backupStatus } from '../../../../../server/backups.ts';
import { DomainError } from '../../../../../shared/contracts.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/backups/restore',{bodyLimit:64*1024*1024},async r=>{const b=r.body as any;if(b?.confirm!==true)throw new DomainError('Confirm complete dataset replacement before restoring',422);return restoreBackup(db,b.backup,destinationConfiguration(b.configuration),b.token,b.operationId);});
}
