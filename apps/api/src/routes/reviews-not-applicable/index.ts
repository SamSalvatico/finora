import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { ReviewOptions } from '@financial-life/data/node/reviews';
import type { ReviewEvidence, ReviewCheckKey } from '@financial-life/domain/reviews';
import { markReviewNotApplicable } from '@financial-life/data/node/reviews';
import { reviewQuerySchema as querystring } from '../../review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/reviews/:month/accounts/:accountId/not-applicable',{schema:{querystring,body:{type:'object',additionalProperties:false,required:['reason'],properties:{reason:{type:'string',maxLength:10000}}}}},async r=>{const {month,accountId}=r.params as {month:string;accountId:string};return markReviewNotApplicable(db,month,accountId,(r.body as {reason:string}).reason,r.query as ReviewOptions);});
}
