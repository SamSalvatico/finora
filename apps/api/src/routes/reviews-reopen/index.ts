import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../routes.ts';
import type { ReviewOptions } from '@financial-life/data/node/reviews';
import type { ReviewEvidence, ReviewCheckKey } from '@financial-life/domain/reviews';
import { reopenReview } from '@financial-life/data/node/reviews';
import { reviewQuerySchema as querystring } from '../../review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/reviews/:month/reopen',{schema:{querystring}},async r=>reopenReview(db,(r.params as {month:string}).month,undefined,r.query as ReviewOptions));
}
