import { resolve } from 'node:path';
import { buildApp } from './app.ts';
import { openDatabase } from './db.ts';
const db = openDatabase(resolve(process.env.FINANCIAL_LIFE_DB || 'data/financial-life.sqlite'));
const app = buildApp({db, uiDirectory:resolve('dist/client')});
const port = Number(process.env.PORT || 3000);
await app.listen({port,host:'127.0.0.1'});
console.log(`Financial Life: http://127.0.0.1:${port}`);
for (const signal of ['SIGINT','SIGTERM'] as const) process.once(signal, async () => {
  await app.close(); db.close(); process.exit(0);
});
