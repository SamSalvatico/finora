import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import type Database from 'better-sqlite3';

export function buildApp({ db, uiDirectory }: { db: Database.Database; uiDirectory?: string }) {
  const app = Fastify({ajv:{customOptions:{coerceTypes:false,removeAdditional:false}}});
  app.get('/api/health', () => ({status:'ok'}));
  if (uiDirectory) app.register(fastifyStatic, {root:uiDirectory});
  return app;
}
