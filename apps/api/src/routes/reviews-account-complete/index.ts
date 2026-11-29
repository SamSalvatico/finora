import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { ReviewOptions } from '../../../../../server/reviews.ts';
import type { ReviewEvidence, ReviewCheckKey } from '../../../../../shared/reviews.ts';
import { completeReviewAccount } from '../../../../../server/reviews.ts';
import { reviewQuerySchema as querystring } from '../../../../../server/review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/reviews/:month/accounts/:accountId/complete',{schema:{querystring}},async r=>{const {month,accountId}=r.params as {month:string;accountId:string};return completeReviewAccount(db,month,accountId,r.query as ReviewOptions);});
}
