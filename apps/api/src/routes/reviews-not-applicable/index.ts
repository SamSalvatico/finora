import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { ReviewOptions } from '../../../../../server/reviews.ts';
import type { ReviewEvidence, ReviewCheckKey } from '../../../../../shared/reviews.ts';
import { markReviewNotApplicable } from '../../../../../server/reviews.ts';
import { reviewQuerySchema as querystring } from '../../../../../server/review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/reviews/:month/accounts/:accountId/not-applicable',{schema:{querystring,body:{type:'object',additionalProperties:false,required:['reason'],properties:{reason:{type:'string',maxLength:10000}}}}},async r=>{const {month,accountId}=r.params as {month:string;accountId:string};return markReviewNotApplicable(db,month,accountId,(r.body as {reason:string}).reason,r.query as ReviewOptions);});
}
