import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseBackupDocument} from '../apps/mobile/src/backup-document.ts';
test('selected JSON documents cannot invoke the private recovery action or cancellation sentinel',()=>{
  for(const json of ['"recovery"','null','[]','1','true','"backup"'])assert.throws(()=>parseBackupDocument(json),/backup object/i);
  assert.deepEqual(parseBackupDocument('{"application":"Financial Life"}'),{application:'Financial Life'});
});
