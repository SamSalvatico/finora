import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { ReviewOptions } from '../../../../../server/reviews.ts';
import type { ReviewEvidence, ReviewCheckKey } from '../../../../../shared/reviews.ts';
import { decideReviewCheck } from '../../../../../server/reviews.ts';
import { reviewQuerySchema as querystring } from '../../../../../server/review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.put('/api/reviews/:month/accounts/:accountId/checks/:key',{schema:{querystring,body:{type:'object',additionalProperties:false,required:['decision','reason','fingerprint'],properties:{decision:{type:'string',enum:['ok','exception']},reason:{type:'string',maxLength:10000},fingerprint:{type:'string'}}}}},async r=>{const {month,accountId,key}=r.params as {month:string;accountId:string;key:ReviewCheckKey};return decideReviewCheck(db,month,accountId,key,r.body as {decision:'ok'|'exception';reason:string;fingerprint:string},r.query as ReviewOptions);});
}
