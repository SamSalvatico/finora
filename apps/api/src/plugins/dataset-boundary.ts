import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { RouteOptions } from '../../../../server/routes.ts';
import { datasetGeneration } from '../../../../server/backups.ts';
import { DomainError } from '../../../../shared/contracts.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 const generations=new WeakMap<FastifyRequest,string>(),active=new Set<FastifyRequest>();
 app.addHook('onRequest',async request=>{generations.set(request,datasetGeneration(db));});
 app.addHook('preHandler',async(request)=>{
  if(!request.url.startsWith('/api/'))return;
  const current=datasetGeneration(db),provided=request.headers['x-dataset-generation'];
  if(!['GET','HEAD','OPTIONS'].includes(request.method)){
   if(generations.get(request)!==current||(provided!==undefined&&provided!==current))throw new DomainError('The dataset was replaced. Reload current data and start a new form or preview.',409,undefined,'dataset_replaced');
   if(request.routeOptions.url==='/api/backups/restore'&&active.size)throw new DomainError('Another write is pending. Wait for it to finish, then preview the replacement again.',409,undefined,'dataset_busy');
   active.add(request);
  }
 });
 app.addHook('onSend',async(request,reply,payload)=>{if(request.url.startsWith('/api/'))reply.header('x-dataset-generation',request.routeOptions.url==='/api/backups/restore'?datasetGeneration(db):generations.get(request)??datasetGeneration(db));return payload;});
 app.addHook('onResponse',async request=>{active.delete(request);});
}
