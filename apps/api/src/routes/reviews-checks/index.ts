import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { ReviewOptions } from '@financial-life/data/node/reviews';
import type { ReviewEvidence, ReviewCheckKey } from '@financial-life/domain/reviews';
import { decideReviewCheck } from '@financial-life/data/node/reviews';
import { reviewQuerySchema as querystring } from '../../review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.put('/api/reviews/:month/accounts/:accountId/checks/:key',{schema:{querystring,body:{type:'object',additionalProperties:false,required:['decision','reason','fingerprint'],properties:{decision:{type:'string',enum:['ok','exception']},reason:{type:'string',maxLength:10000},fingerprint:{type:'string'}}}}},async r=>{const {month,accountId,key}=r.params as {month:string;accountId:string;key:ReviewCheckKey};return decideReviewCheck(db,month,accountId,key,r.body as {decision:'ok'|'exception';reason:string;fingerprint:string},r.query as ReviewOptions);});
}
