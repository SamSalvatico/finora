import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { ReviewOptions } from '../../../../../server/reviews.ts';
import type { ReviewEvidence, ReviewCheckKey } from '../../../../../shared/reviews.ts';
import { saveReviewEvidence } from '../../../../../server/reviews.ts';
import { reviewQuerySchema as querystring } from '../../../../../server/review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.put('/api/reviews/:month/accounts/:accountId/evidence',{schema:{querystring,body:{type:'object'}}},async r=>{const {month,accountId}=r.params as {month:string;accountId:string};return saveReviewEvidence(db,month,accountId,r.body as ReviewEvidence,r.query as ReviewOptions);});
}
