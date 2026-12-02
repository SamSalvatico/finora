import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from '@financial-life/data/node/db';
import { createAuthenticatedApi } from './helpers/authenticated-api.ts';
import { listRecords, saveBatch, mutateRecord } from '@financial-life/data/node/records';
import { holdingsAt, wealthSeries, historyRange } from '@financial-life/data/node/reports';
import { seedImportDatabase } from './fixtures/imports.ts';

async function setup(t: any) {
  const db = openDatabase(':memory:'), {app, inject} = await createAuthenticatedApi({ db });
  t.after(async () => { await app.close(); db.close(); });
  const { account, instrument } = seedImportDatabase(db);
  const row = { accountId: account.id, instrumentId: instrument.id, date: '2026-11-05', action: 'buy', quantity: '10', quote: '100', fee: '5', actualTotal: null, cashAdjustment: true };
  const post = (body: object, id = randomUUID()) => inject({ method: 'POST', url: '/api/transactions', headers: { host: 'localhost' }, payload: { ...body, saveId: id } });
  const cash = (date: string) => holdingsAt(db, date, { includeCash: true, accountIds: [account.id] }).cash[0];
  return { db, app, account, instrument, row, post, cash , inject};
}

test('selected adjustments preserve snapshots, use settlement totals, and reset strictly after each snapshot', async t => {
  const { db, row, account, post, cash } = await setup(t);
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-01', balance: '10000' }] });
  const saved = await post(row); assert.equal(saved.statusCode, 201);
  assert.equal(cash('2026-11-05').value, '8995');
  assert.equal(cash('2026-11-05').sourceDate, '2026-11-01');
  assert.equal(cash('2026-11-05').calculated, true);
  assert.equal(listRecords(db, 'cash')[0].balance, '10000');
  const id = saved.json().id;
  mutateRecord(db, 'transactions', [id], { actualTotal: '1010' });
  assert.equal(cash('2026-11-05').value, '8990');
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-05', balance: '5000' }, { accountId: account.id, date: '2026-11-08', balance: '9200' }] });
  assert.equal(cash('2026-11-05').value, '5000');
  await post({ ...row, date: '2026-11-09', actualTotal: '200' });
  assert.equal(cash('2026-11-09').value, '9000');
  mutateRecord(db, 'transactions', [id], { actualTotal: '1100' });
  assert.equal(cash('2026-11-09').value, '9000');
  mutateRecord(db, 'cash', [account.id, '2026-11-08']);
  mutateRecord(db, 'cash', [account.id, '2026-11-05']);
  assert.equal(cash('2026-11-09').value, '8700');
  assert.equal(wealthSeries(db, '2026-11-04', '2026-11-05', { includeCash: true })[1].cashValue, '8900');
});

test('unknown cash stays unknown and zero settlement keeps its link; negative signed proceeds are retained', async t => {
  const { db, row, post, cash, account } = await setup(t);
  const bought = await post({ ...row, actualTotal: '0' });
  assert.equal(bought.statusCode, 201); assert.equal(bought.json().cashAdjustment, true);
  assert.equal(cash('2026-11-05').value, null);
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-08', balance: '100' }] });
  assert.equal(cash('2026-11-05').value, null); assert.equal(cash('2026-11-08').value, '100');
  await post({ ...row, date: '2026-11-09', action: 'sell', quote: '0' });
  assert.equal(cash('2026-11-09').value, '95');
  await post({ ...row, date: '2026-11-10', actualTotal: '150' });
  assert.equal(cash('2026-11-10').value, '-55');
});

test('manual retries are durable and atomic while deliberately identical new saves remain distinct', async t => {
  const { db, post, row } = await setup(t);
  const saveId = randomUUID(), first = await post(row, saveId), again = await post(row, saveId);
  assert.equal(first.statusCode, 201); assert.deepEqual(again.json(), first.json());
  assert.equal(listRecords(db, 'transactions').length, 1);
  assert.equal((await post({ ...row, quote: '101' }, saveId)).statusCode, 409);
  assert.equal((await post(row)).statusCode, 201); assert.equal(listRecords(db, 'transactions').length, 2);
  db.exec("CREATE TRIGGER reject_adjustment BEFORE INSERT ON cash_adjustments BEGIN SELECT RAISE(ABORT,'reject adjustment'); END");
  assert.equal((await post({ ...row, date: '2026-11-06' })).statusCode, 409);
  assert.equal(listRecords(db, 'transactions').length, 2);
  assert.equal(listRecords(db, 'prices').length, 1);
  assert.equal((db.prepare('SELECT count(*) AS n FROM manual_save_receipts').get() as any).n, 2);
});

test('disabled cash tracking retains corrections and enforces explicit removal on ineligible account changes', async t => {
  const { db, post, row, account, cash } = await setup(t);
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-01', balance: '10000' }] });
  const id = (await post(row)).json().id;
  mutateRecord(db, 'accounts', [account.id], { holdsCash: false });
  mutateRecord(db, 'transactions', [id], { quote: '110' });
  assert.equal(holdingsAt(db, '2026-11-05', { includeCash: true }).cash.length, 0);
  assert.equal((await post(row)).statusCode, 422);
  assert.throws(() => mutateRecord(db, 'accounts', [account.id], { kind: 'bank' }));
  db.exec("INSERT INTO accounts(id,name,institution,kind) VALUES('bank','Bank','Bank','bank'),('b','Other','Bank','broker')");
  assert.throws(() => mutateRecord(db, 'transactions', [id], { accountId: 'bank' }));
  mutateRecord(db, 'accounts', [account.id], { holdsCash: true });
  assert.equal(cash('2026-11-05').value, '8895');
  mutateRecord(db, 'transactions', [id], { accountId: 'b' }); assert.equal(cash('2026-11-05').value, '10000');
  mutateRecord(db, 'transactions', [id], { accountId: account.id });
  mutateRecord(db, 'accounts', [account.id], { holdsCash: false });
  mutateRecord(db, 'transactions', [id], { cashAdjustment: false, accountId: 'bank' });
  assert.equal(listRecords(db, 'transactions')[0].cashAdjustment, undefined);
  mutateRecord(db, 'accounts', [account.id], { kind: 'bank' });
});

test('bulk entry has no cash effect but individual edits can enable or remove a link', async t => {
  const { db, row, account, cash } = await setup(t);
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-01', balance: '10000' }] });
  saveBatch(db, { kind: 'transactions', rows: [row] });
  assert.equal(cash('2026-11-05').value, '10000');
  const id = listRecords(db, 'transactions')[0].id;
  mutateRecord(db, 'transactions', [id], { cashAdjustment: true });
  assert.equal(cash('2026-11-05').value, '8995');
  mutateRecord(db, 'transactions', [id]); assert.equal(cash('2026-11-05').value, '10000');
});

test('cash preview is dated, replaces an edited effect, and explains snapshot coverage', async t => {
  const { db, app, post, row, account , inject} = await setup(t);
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-01', balance: '100' }] });
  const preview = async (body: object) => (await inject({ method: 'POST', url: '/api/transactions/cash-preview', headers: { host: 'localhost' }, payload: body })).json();
  assert.deepEqual(await preview(row), { effectiveDate: '2026-11-05', change: '-1005', sourceDate: '2026-11-01', value: '-905', covered: false });
  const id = (await post(row)).json().id;
  assert.equal((await preview({ ...row, actualTotal: '150', transactionId: id })).value, '-50');
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-05', balance: '20' }] });
  assert.equal((await preview(row)).covered, true);
  assert.equal((await preview(row)).value, '20');
  assert.equal(historyRange(db, { includeCash: true, assetTypes: ['bond'] }).to, '2026-11-05');
});

test('percentage quotes, signed disposals and future dates use exact settlement cash', async t => {
  const { db, post, row, account, instrument, cash } = await setup(t);
  db.prepare("UPDATE instruments SET quotation='percentage' WHERE id=?").run(instrument.id);
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-01', balance: '10000' }] });
  const bought = await post({ ...row, quantity: '1000', quote: '98', fee: '2.345' });
  assert.equal(cash('2026-11-05').value, '9017.655');
  const sold = await post({ ...row, date: '2026-11-06', quantity: '100', action: 'redemption', quote: '120', fee: '5' });
  assert.equal(sold.statusCode, 201); assert.equal(cash('2026-11-06').value, '9132.655');
  await post({ ...row, date: '2026-12-01', quantity: '1', actualTotal: '10' });
  assert.equal(cash('2026-11-30').value, '9132.655');
  assert.equal(cash('2026-12-01').value, '9122.655');
  const filtered = holdingsAt(db, '2026-12-01', { includeCash: true, assetTypes: ['stock'] });
  assert.equal(filtered.cashValue, '9122.655'); assert.equal(filtered.total, '9122.655');
  assert.equal(historyRange(db, { includeCash: true, assetTypes: ['stock'] }).to, '2026-12-01');
  assert.equal(historyRange(db, { includeCash: false, assetTypes: ['stock'] }).to, null);
  mutateRecord(db, 'transactions', [sold.json().id]);
  mutateRecord(db, 'transactions', [bought.json().id], { date: '2026-11-07', actualTotal: '0' });
  assert.equal(cash('2026-11-05').value, '10000'); assert.equal(cash('2026-11-07').value, '10000');
});

test('price or adjustment failures roll back all create and correction writes', async t => {
  const { db, post, row } = await setup(t);
  db.exec("CREATE TRIGGER reject_price BEFORE INSERT ON prices BEGIN SELECT RAISE(ABORT,'reject price'); END");
  assert.equal((await post(row)).statusCode, 409);
  assert.equal(listRecords(db, 'transactions').length, 0);
  assert.equal((db.prepare('SELECT count(*) AS n FROM cash_adjustments').get() as any).n, 0);
  assert.equal((db.prepare('SELECT count(*) AS n FROM manual_save_receipts').get() as any).n, 0);
  db.exec('DROP TRIGGER reject_price');
  const saved = (await post(row)).json();
  db.exec("CREATE TRIGGER reject_correction BEFORE UPDATE ON cash_adjustments BEGIN SELECT RAISE(ABORT,'reject correction'); END");
  assert.throws(() => mutateRecord(db, 'transactions', [saved.id], { quote: '110' }));
  assert.equal(listRecords(db, 'transactions')[0].quote, '100');
  assert.equal((db.prepare('SELECT amount FROM cash_adjustments').get() as any).amount, '-1005');
});


test('manual save receipts survive a database restart and keep the original response', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'financial-life-cash-retry-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'data.sqlite');
  let db = openDatabase(path), {app, inject} = await createAuthenticatedApi({ db });
  const { account, instrument } = seedImportDatabase(db);
  const input = { accountId: account.id, instrumentId: instrument.id, date: '2026-11-05', action: 'buy', quantity: '1', quote: '100', fee: '0', cashAdjustment: true, saveId: randomUUID() };
  const send = () => inject({ method: 'POST', url: '/api/transactions', headers: { host: 'localhost' }, payload: input });
  const first = await send(); assert.equal(first.statusCode, 201);
  await app.close(); db.close();
  db = openDatabase(path); ({app, inject} = await createAuthenticatedApi({ db }));
  t.after(async () => { await app.close(); db.close(); });
  const retried = await send(); assert.equal(retried.statusCode, 201); assert.deepEqual(retried.json(), first.json());
  assert.equal(listRecords(db, 'transactions').length, 1);
  assert.equal((db.prepare('SELECT count(*) AS n FROM cash_adjustments').get() as any).n, 1);
});
