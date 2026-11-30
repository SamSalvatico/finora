import { readDuringConflict } from "@financial-life/sync/read-view";
import type { FastifyInstance } from "fastify";
import type { RouteOptions } from "../../routes.ts";
import type { ReviewOptions } from "@financial-life/data/node/reviews";
import type {
  ReviewEvidence,
  ReviewCheckKey,
} from "@financial-life/domain/reviews";
import { monthlyReview } from "@financial-life/data/node/reviews";
import { reviewQuerySchema as querystring } from "../../review-schemas.ts";
export default async function (app: FastifyInstance, { db }: RouteOptions) {
  app.get("/api/reviews/:month", { schema: { querystring } }, async (r) =>
    readDuringConflict(db, () =>
      monthlyReview(
        db,
        (r.params as { month: string }).month,
        r.query as ReviewOptions,
      ),
    ),
  );
}
