import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { ReviewOptions } from '../../../../../server/reviews.ts';
import type { ReviewEvidence, ReviewCheckKey } from '../../../../../shared/reviews.ts';
import { monthlyReview } from '../../../../../server/reviews.ts';
import { reviewQuerySchema as querystring } from '../../../../../server/review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.get('/api/reviews/:month',{schema:{querystring}},async r=>monthlyReview(db,(r.params as {month:string}).month,r.query as ReviewOptions));
}
