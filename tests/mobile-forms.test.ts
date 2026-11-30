import { test } from 'node:test';
import assert from 'node:assert/strict';
import { updateForm } from '../apps/mobile/src/forms.ts';
test('changing a pricing listing or quotation requires fresh confirmation',()=>{
  const form={eodhdTicker:'OLD',eodhdExchange:'MI',quotation:'per-unit',eodhdQuotationConfirmed:true};
  for(const [field,value]of [['eodhdTicker','NEW'],['eodhdExchange','PA'],['quotation','percentage']]){
    assert.equal(updateForm(form,field,value).eodhdQuotationConfirmed,false);
  }
  assert.equal(updateForm(form,'name','Renamed').eodhdQuotationConfirmed,true);
  assert.equal(updateForm(form,'eodhdTicker','OLD').eodhdQuotationConfirmed,true);
});
import { ErrorMessage } from '../apps/mobile/src/errors.ts';
import { DomainError } from '@financial-life/domain/contracts';
test('financial row validation errors show the actual correction',()=>{
  assert.match(ErrorMessage(new DomainError('Batch not saved',422,[{field:'quantity',message:'Sale exceeds the available quantity'}])),/quantity: Sale exceeds/);
});
