import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { ReviewOptions } from '@financial-life/data/node/reviews';
import type { ReviewEvidence, ReviewCheckKey } from '@financial-life/domain/reviews';
import { completeReviewAccount } from '@financial-life/data/node/reviews';
import { reviewQuerySchema as querystring } from '../../review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/reviews/:month/accounts/:accountId/complete',{schema:{querystring}},async r=>{const {month,accountId}=r.params as {month:string;accountId:string};return completeReviewAccount(db,month,accountId,r.query as ReviewOptions);});
}
