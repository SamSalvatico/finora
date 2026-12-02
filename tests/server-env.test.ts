import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Fastify from "fastify";
import { loadServerEnvironment } from "../apps/api/src/env.ts";

test("server environment loads dotenv values while inherited variables take precedence", async t => {
 const dir = mkdtempSync(join(tmpdir(), "server-env-"));
 const path = join(dir, ".env");
 writeFileSync(path, "EODHD_API_KEY=from-file\nEODHD_MIN_PRICE_DATE_GAP_DAYS=12\nPORT=3456\n");
 const original = { ...process.env }; t.after(() => { process.env = original; rmSync(dir,{recursive:true,force:true}); });
 delete process.env.EODHD_API_KEY; delete process.env.EODHD_MIN_PRICE_DATE_GAP_DAYS; process.env.PORT = "4444";
 const app=Fastify(); t.after(()=>app.close());
 await loadServerEnvironment(app,path);
 assert.equal(process.env.EODHD_API_KEY,"from-file");
 assert.equal(process.env.EODHD_MIN_PRICE_DATE_GAP_DAYS,"12");
 assert.equal(process.env.PORT,"4444");
});

test("server routes remain available after loading a missing optional dotenv file", async t => {
 const { createServer } = await import("../apps/api/src/app.ts");
 const { openDatabase } = await import("@financial-life/data/node/db");
 const app = createServer(), db = openDatabase(":memory:"); t.after(async()=>{await app.close();db.close();});
 await loadServerEnvironment(app, join(tmpdir(), "missing-financial-life-env"));
 const {createAuthenticatedApi}=await import("./helpers/authenticated-api.ts");
 const {inject}=await createAuthenticatedApi({app,db});
 const response=await inject({method:"GET",url:"/api/health"});
 assert.equal(response.statusCode,200);
 assert.deepEqual(response.json(),{status:"ok"});
});
