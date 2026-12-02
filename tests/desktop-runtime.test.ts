import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, readFileSync, statSync, symlinkSync, linkSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "@financial-life/data/node/db";
import type { TestContext } from "node:test";

const entry = fileURLToPath(new URL("../apps/api/src/index.ts", import.meta.url));

function start(t: TestContext, database: string, port = 0, launcher = true, umask?: number) {
  const preload = umask === undefined ? [] : ['--import', `data:text/javascript,process.umask(${umask})`];
  const child = spawn(process.execPath, [...preload, entry], {
    cwd: tmpdir(),
    env: { ...process.env, PORT: String(port), FINANCIAL_LIFE_DB: database, FINANCIAL_LIFE_LAUNCHER: launcher ? "1" : "0" },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let output = "", errors = "";
  const exited = once(child, "exit");
  child.stdout.on("data", chunk => { output += chunk; });
  child.stderr.on("data", chunk => { errors += chunk; });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    await exited;
  });
  async function ready() {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const match = output.match(/Financial Life: (http:\/\/127\.0\.0\.1:\d+)/);
      if (match) return match[1];
      assert.equal(child.exitCode, null, errors);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.fail(`Server did not become ready: ${errors}`);
  }
  return { child, exited, ready, output: () => output, errors: () => errors };
}

test('standalone startup secures new and existing SQLite datasets under umask 022', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'standalone-permissions-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const privateParent=join(directory,'new-data'),existingParent=join(directory,'existing-data');
  const fresh=join(privateParent,'ledger.sqlite'),existing=join(existingParent,'ledger.sqlite');
  mkdirSync(existingParent,{mode:0o755});chmodSync(existingParent,0o755);
  const previous=openDatabase(existing);
  previous.pragma('journal_mode = WAL');
  previous.exec("CREATE TABLE permission_check (value TEXT); INSERT INTO permission_check VALUES ('retained')");
  const reader=openDatabase(existing);
  reader.prepare('SELECT value FROM permission_check').get();
  previous.close();
  try {
    const mode=(path:string)=>statSync(path).mode&0o777;
    const sidecars=['-journal','-wal','-shm'];
    for (const suffix of ['',...sidecars])if(existsSync(existing+suffix))chmodSync(existing+suffix,0o644);
    assert.ok(existsSync(existing+'-wal'));
    for (const [database,parent,parentMode] of [[fresh,privateParent,0o700],[existing,existingParent,0o755]] as const) {
      const server=start(t,database,0,false,0o022);
      await server.ready();
      assert.equal(mode(parent),parentMode);
      assert.equal(mode(database),0o600);
      for (const suffix of sidecars)if(existsSync(database+suffix))assert.equal(mode(database+suffix),0o600,suffix);
      server.child.kill('SIGTERM');assert.deepEqual(await within(server.exited),[0,null]);
    }
    assert.deepEqual(reader.prepare('SELECT value FROM permission_check').get(),{value:'retained'});
  } finally {reader.close();}
});

async function within<T>(promise: Promise<T>, milliseconds = 3000): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([promise, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("The owned server did not stop")), milliseconds);
    })]);
  } finally { clearTimeout(timer!); }
}

test("launcher readiness reports the owned server's actual listening address", async t => {
  const directory = mkdtempSync(join(tmpdir(), "desktop-runtime-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const server = start(t, join(directory, "financial-life.sqlite"));
  const address = await server.ready();
  assert.notEqual(new URL(address).port, "0");
  assert.deepEqual(await (await fetch(address + "/api/health")).json(), { status: "ok" });
  server.child.kill("SIGTERM");
  assert.deepEqual(await within(server.exited), [0, null]);
});

test("losing the launcher pipe closes SQLite and preserves financial state across restart", async t => {
  const directory = mkdtempSync(join(tmpdir(), "desktop-disconnect-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "financial-life.sqlite");
  const first = start(t, path);
  await first.ready();
  first.child.stdin.end();
  assert.deepEqual(await within(first.exited), [0, null]);
  const db = openDatabase(path);
  db.exec("CREATE TABLE desktop_persistence_check (value TEXT); INSERT INTO desktop_persistence_check VALUES ('retained')");
  db.close();
  const second = start(t, path);
  await second.ready();
  second.child.kill("SIGTERM");
  assert.deepEqual(await within(second.exited), [0, null]);
  const reopened = openDatabase(path);
  try {
    assert.deepEqual(reopened.prepare("SELECT value FROM desktop_persistence_check").get(), { value: "retained" });
    assert.equal(reopened.pragma("integrity_check", { simple: true }), "ok");
  } finally { reopened.close(); }
});

test("an occupied port exits without reporting readiness or stopping the other listener", async t => {
  const directory = mkdtempSync(join(tmpdir(), "desktop-port-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const listener = createServer();
  await new Promise<void>(resolve => listener.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise<void>(resolve => listener.close(() => resolve())));
  const address = listener.address();
  assert.ok(address && typeof address !== "string");
  const server = start(t, join(directory, "financial-life.sqlite"), address.port);
  const [code] = await within(server.exited);
  assert.notEqual(code, 0);
  assert.match(server.errors(), /EADDRINUSE/);
  assert.doesNotMatch(server.output(), /Financial Life: http/);
  assert.equal(listener.listening, true);
});

test('local setup and recovery use the actual port without logging capabilities',async t=>{
 const {issueLocalAccessCapability}=await import('../apps/api/src/access-control.ts');
 const directory=mkdtempSync(join(tmpdir(),'runtime access with spaces-'));t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const databasePath=join(directory,'financial life.sqlite'),server=start(t,databasePath),origin=await server.ready();
 const setupURL=new URL(await issueLocalAccessCapability({databasePath,purpose:'setup'}));assert.equal(setupURL.origin,origin);
 const capability=new URLSearchParams(setupURL.hash.slice(1)).get('capability');
 const complete=async(purpose:string,capability:string|null,pin:string)=>fetch(origin+'/api/access/setup',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({capability,purpose,pin,confirmation:pin})});
 const setup=await complete('setup',capability,'123456');assert.equal(setup.status,200,await setup.clone().text());
 const cookie=setup.headers.get('set-cookie')!.split(';')[0],{csrf,proof}=await setup.json();
 assert.equal((await fetch(origin+'/api/accounts',{method:'POST',headers:{origin,cookie,'x-app-proof':proof,'x-app-csrf':csrf,'content-type':'application/json'},body:JSON.stringify({name:'Retained',institution:'Bank',kind:'bank'})})).status,201);
 assert.equal((await complete('setup',capability,'123456')).status,403);
 const recoveryURL=new URL(await issueLocalAccessCapability({databasePath,purpose:'recover'}));
 assert.equal((await fetch(origin+'/api/accounts',{headers:{cookie,'x-app-proof':proof}})).status,401);
 const recovery=await complete('recover',new URLSearchParams(recoveryURL.hash.slice(1)).get('capability'),'654321');assert.equal(recovery.status,200);
 const records=await fetch(origin+'/api/accounts',{headers:{cookie:recovery.headers.get('set-cookie')!.split(';')[0],'x-app-proof':(await recovery.json()).proof}});assert.equal((await records.json())[0].name,'Retained');
 assert.equal(server.output().includes(capability!),false);assert.equal(server.errors().includes(capability!),false);
 server.child.kill('SIGTERM');await within(server.exited);
});


test('standalone servers exclusively own the dataset before loading access state', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'standalone-owner-'));
  t.after(() => rmSync(directory, {recursive:true, force:true}));
  const database = join(directory, 'financial-life.sqlite');
  const first = start(t, database, 0, false);
  const origin = await first.ready();
  const runtime = readFileSync(database+'.access/runtime.json', 'utf8');
  const second = start(t, database, 0, false);
  assert.notEqual((await within(second.exited))[0], 0);
  assert.match(second.errors(), /dataset is already open/i);
  assert.equal(readFileSync(database+'.access/runtime.json', 'utf8'), runtime);
  assert.equal((await fetch(origin+'/api/health')).status, 200);
  const alias = join(directory, 'alias.sqlite');
  symlinkSync(database, alias);
  const aliased = start(t, alias, 0, false);
  assert.notEqual((await within(aliased.exited))[0], 0);
  assert.match(aliased.errors(), /dataset is already open/i);
  first.child.kill('SIGKILL');
  await within(first.exited);
  const restarted = start(t, database, 0, false);
  await restarted.ready();
  restarted.child.kill('SIGTERM');
  assert.deepEqual(await within(restarted.exited), [0, null]);
});

test('configured dataset symlink supports local setup and recovery commands',async t=>{
 const {issueLocalAccessCapability}=await import('../apps/api/src/access-control.ts');
 const directory=mkdtempSync(join(tmpdir(),'alias-access-'));
 t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const target=join(directory,'target.sqlite'),alias=join(directory,'alias.sqlite');
 openDatabase(target).close();symlinkSync(target,alias);
 const server=start(t,alias,0,false),origin=await server.ready();
 for(const purpose of ['setup','recover'] as const) {
  const link=new URL(await issueLocalAccessCapability({databasePath:alias,purpose}));
  const response=await fetch(origin+'/api/access/setup',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({capability:new URLSearchParams(link.hash.slice(1)).get('capability'),purpose,pin:'123456',confirmation:'123456'})});
  assert.equal(response.status,200,await response.clone().text());
 }
 server.child.kill('SIGTERM');assert.deepEqual(await within(server.exited),[0,null]);
});


test('hard-linked dataset names cannot create a second access authority',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'hardlink-owner-'));
 t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const database=join(directory,'dataset.sqlite'),alias=join(directory,'hardlink.sqlite');
 const first=start(t,database,0,false);await first.ready();linkSync(database,alias);
 const second=start(t,alias,0,false);
 assert.notEqual((await within(second.exited))[0],0);
 assert.match(second.errors(),/multiple hard links/i);
 first.child.kill('SIGTERM');await within(first.exited);
 const restarted=start(t,database,0,false);
 assert.notEqual((await within(restarted.exited))[0],0);
 assert.match(restarted.errors(),/multiple hard links/i);
});
