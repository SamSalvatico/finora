import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { ReviewOptions } from '@financial-life/data/node/reviews';
import type { ReviewEvidence, ReviewCheckKey } from '@financial-life/domain/reviews';
import { saveReviewEvidence } from '@financial-life/data/node/reviews';
import { reviewQuerySchema as querystring } from '../../review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.put('/api/reviews/:month/accounts/:accountId/evidence',{schema:{querystring,body:{type:'object'}}},async r=>{const {month,accountId}=r.params as {month:string;accountId:string};return saveReviewEvidence(db,month,accountId,r.body as ReviewEvidence,r.query as ReviewOptions);});
}
