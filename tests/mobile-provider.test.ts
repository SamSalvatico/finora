import {test} from 'node:test';
import assert from 'node:assert/strict';
import {eodhdProvider} from '@financial-life/data/portable/prices';
test('provider deadline stays active while response JSON is still being read',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  let bodySignal:AbortSignal|undefined,finish!:(value:unknown)=>void;
  t.mock.method(globalThis,'fetch',async(_url:unknown,options:{signal:AbortSignal})=>{
    bodySignal=options.signal;
    return {ok:true,json:()=>new Promise(resolve=>{finish=resolve;})};
  });
  const pending=eodhdProvider('test-key','TEST','MI','2026-10-20');
  await Promise.resolve();await Promise.resolve();
  t.mock.timers.tick(15000);
  const aborted=bodySignal?.aborted;
  finish([]);await pending.catch(()=>{});
  assert.equal(aborted,true);
});
