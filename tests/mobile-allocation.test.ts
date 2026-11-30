import {test} from 'node:test';
import assert from 'node:assert/strict';
import {allocationGroups} from '@financial-life/domain/allocation';
import type { HoldingsReport } from '@financial-life/domain/contracts';
const report=JSON.parse((await import('node:fs')).readFileSync('apps/mobile/src/native-fixture.json','utf8')).report as HoldingsReport;
test('shared allocation suppresses weights for negative cash and retains known partial groups',()=>{
  const negative={...report,complete:true,total:'90',holdings:[{...report.holdings[0],value:'100'}],cash:[{accountId:'a',accountName:'A',value:'-10',sourceDate:'2026-10-31'}]};
  assert.ok(allocationGroups(negative,'exposure').every(group=>group.percentage===null));
  const incomplete={...negative,complete:false,total:null,cash:[{...negative.cash[0],value:'10'},{...negative.cash[0],accountId:'b',value:null}],holdings:[...negative.holdings,{...negative.holdings[0],instrumentId:'unknown',value:null}]};
  const groups=allocationGroups(incomplete,'exposure');
  assert.equal(groups.find(group=>group.id==='cash')?.value,null);
  assert.equal(groups.find(group=>group.id==='cash')?.knownSubtotal,'10');
  assert.equal(groups.find(group=>group.id==='government-bonds')?.value,null);
  assert.equal(groups.find(group=>group.id==='government-bonds')?.knownSubtotal,'100');
});
