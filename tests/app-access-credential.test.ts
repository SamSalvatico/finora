import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, statSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppAccess } from '../apps/api/src/access.ts';
function fixture(t: {after: (fn:()=>void)=>void}) {
  const dir = mkdtempSync(join(tmpdir(), 'credential-'));
  t.after(() => rmSync(dir, {recursive:true,force:true}));
  const statePath = join(dir,'private','state.json');
  let time = 1000;
  return {statePath, now:()=>time, advance:(ms:number)=>{time+=ms;}};
}
test('validates six digits and confirmation', async t => {
  const f = fixture(t), a = createAppAccess(f);
  for (const [pin, confirmation] of [['12345','12345'],['abcdef','abcdef'],['123456','654321'],['1234567','1234567']])
    await assert.rejects(a.replaceCredential(pin, confirmation));
  assert.equal(a.configured(),false);
  await a.replaceCredential('012345','012345');
  await a.verifyPin('012345');
});
test('stores a salted verifier outside the database', async t => {
  const f = fixture(t), a = createAppAccess(f);
  await a.replaceCredential('123456','123456');
  const first = readFileSync(f.statePath,'utf8');
  assert.equal(first.includes('123456'),false);
  assert.equal(statSync(f.statePath).mode & 0o777, 0o600);
  assert.equal(statSync(join(f.statePath,'..')).mode & 0o777, 0o700);
  await a.replaceCredential('123456','123456');
  assert.notEqual(readFileSync(f.statePath,'utf8'),first);
  await createAppAccess(f).verifyPin('123456');
});
test('persists a shared attempt budget', async t => {
  const f = fixture(t), a = createAppAccess(f);
  await a.replaceCredential('123456','123456');
  for (let i=0;i<5;i++) await assert.rejects(a.verifyPin('000000'));
  assert.equal(a.retryAt(),31000);
  const reopened = createAppAccess(f);
  assert.equal(reopened.retryAt(),a.retryAt());
  await assert.rejects(reopened.verifyPin('123456'), {status:429});
  f.advance(30000);
  await reopened.verifyPin('123456');
  assert.equal(reopened.retryAt(),0);
});
test('rejects invalid credential state', async t => {
  const f = fixture(t), a = createAppAccess(f);
  await a.replaceCredential('123456','123456');
  for (const body of ['{','{}',JSON.stringify({...JSON.parse(readFileSync(f.statePath,'utf8')),N:2**30})]) {
    writeFileSync(f.statePath,body);
    const corrupt = createAppAccess(f);
    assert.equal(corrupt.recoveryRequired(),true);
    await assert.rejects(corrupt.verifyPin('123456'));
  }
});
test('parallel failures cannot evade the attempt budget', async t => {
  const f=fixture(t), a=createAppAccess(f);
  await a.replaceCredential('123456','123456');
  const results=await Promise.allSettled(Array.from({length:10},()=>a.verifyPin('000000')));
  assert.equal(results.every(r=>r.status==='rejected'),true);
  assert.equal(a.retryAt(),31000);
  await assert.rejects(a.verifyPin('123456'), {status:429});
});

test('credential JSON requires string salt and verifier values',async t=>{
 const f=fixture(t),a=createAppAccess(f);await a.replaceCredential('123456','123456');
 const saved=JSON.parse(readFileSync(f.statePath,'utf8'));
 for(const field of ['salt','key']) {
  writeFileSync(f.statePath,JSON.stringify({...saved,[field]:[saved[field]]}));
  const invalid=createAppAccess(f);assert.equal(invalid.recoveryRequired(),true);await assert.rejects(invalid.verifyPin('123456'));
 }
});
