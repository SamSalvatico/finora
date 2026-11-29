import type { FastifyInstance } from 'fastify';
import type { RouteOptions } from '../../../../../server/routes.ts';
import type { ReviewOptions } from '../../../../../server/reviews.ts';
import type { ReviewEvidence, ReviewCheckKey } from '../../../../../shared/reviews.ts';
import { reopenReview } from '../../../../../server/reviews.ts';
import { reviewQuerySchema as querystring } from '../../../../../server/review-schemas.ts';
export default async function(app:FastifyInstance,{db}:RouteOptions){
 app.post('/api/reviews/:month/reopen',{schema:{querystring}},async r=>reopenReview(db,(r.params as {month:string}).month,undefined,r.query as ReviewOptions));
}
