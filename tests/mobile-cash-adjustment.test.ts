import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { openDatabase } from '@financial-life/data/node/db';
import { listRecords, mutateRecord, saveBatch, saveManualTransaction } from '@financial-life/data/portable/records';
import { listCashAdjustments } from '@financial-life/data/portable/cash';
import { Decimal } from '@financial-life/domain/finance';
import { seedImportDatabase } from './fixtures/imports.ts';
import { updateForm } from '../apps/mobile/src/forms.ts';

const editorFile = new URL('../apps/mobile/src/screens/Editor.tsx', import.meta.url);
const mobileRequire = createRequire(editorFile);
const expoRequire = createRequire(realpathSync(mobileRequire.resolve('expo/package.json')));
const React = mobileRequire('react');
const { act, create } = mobileRequire('react-test-renderer');
const { transformSync } = expoRequire('@babel/core');
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

test('the mobile sale editor offers a net cash adjustment with optional fields collapsed', async t => {
  const db = openDatabase(':memory:');
  t.after(() => db.close());
  mobileRequire('@financial-life/sync/local').initializeReplica(db);
  const { account, instrument } = seedImportDatabase(db);
  const trade = { accountId: account.id, instrumentId: instrument.id, quantity: '1', fee: '0', actualTotal: null };
  saveBatch(db, { kind: 'cash', rows: [{ accountId: account.id, date: '2026-11-01', balance: '500' }] });
  saveManualTransaction(db, { ...trade, date: '2026-11-01', action: 'buy', quote: '80' });
  const row = saveManualTransaction(db, { ...trade, date: '2026-11-02', action: 'sell', quote: '100', fee: '5' });

  const modules: Record<string, unknown> = {
    'react-native': {
      BackHandler: { addEventListener: () => ({ remove() {} }) },
      View: 'View', KeyboardAvoidingView: 'KeyboardAvoidingView', Platform: { OS: 'android' }, ScrollView: 'ScrollView',
    },
    'react-native-paper': {
      Appbar: { Header: 'Header', Content: 'HeaderTitle', BackAction: 'BackAction' },
      Button: 'Button', Checkbox: { Item: 'Checkbox' }, Text: 'Text', SegmentedButtons: 'SegmentedButtons',
      useTheme: () => ({ colors: {} }),
    },
    'expo-crypto': { randomUUID },
    '../components': {
      Field: 'Field', Choice: 'Choice', SearchChoice: 'SearchChoice', Notice: 'Notice', styles: {}, ErrorMessage: String,
      money: (value: string) => `${new Decimal(value).toFixed(2)} EUR`,
    },
    '../storage': { today: () => '2026-11-02' },
    '../forms': { updateForm },
  };
  const { code } = transformSync(readFileSync(editorFile, 'utf8'), {
    filename: editorFile.pathname, configFile: false, babelrc: false,
    presets: [expoRequire.resolve('@babel/preset-typescript')],
    plugins: [[expoRequire.resolve('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }],
      expoRequire.resolve('@babel/plugin-transform-modules-commonjs')],
  });
  const exports: any = {};
  new Function('require', 'exports', code)((name: string) => modules[name] ?? mobileRequire(name), exports);

  let tree: any;
  await act(async () => { tree = create(React.createElement(exports.Editor, { db, request: { kind: 'transactions', row }, onSaved() {} })); });
  try {
    const cashCheckbox = () => tree.root.findAllByType('Checkbox').find((item: any) => item.props.label === 'Adjust broker cash');
    const choice = cashCheckbox();
    assert.ok(choice, 'The cash adjustment is visible with optional fields collapsed');
    assert.equal(choice.props.status, 'unchecked');
    assert.equal(Boolean(choice.props.disabled), false);
    await act(async () => choice.props.onPress());
    const preview = JSON.stringify(tree.toJSON());
    assert.match(preview, /\+95\.00 EUR/);
    assert.match(preview, /595\.00 EUR/);
    const save = tree.root.findAllByType('Button').find((button: any) => React.Children.toArray(button.props.children).join('') === 'Save transaction');
    assert.ok(save);
    await act(async () => save.props.onPress());
    assert.equal(listCashAdjustments(db).find(adjustment => adjustment.transactionId === row.id)?.amount, '95');
    assert.equal(listRecords(db, 'cash')[0].balance, '500');

    mutateRecord(db, 'accounts', [account.id], { holdsCash: false });
    const savedSale = listRecords(db, 'transactions').find(trade => trade.id === row.id);
    await act(async () => tree.update(React.createElement(exports.Editor, { db, request: { kind: 'transactions', row: savedSale }, key: 'correction' })));
    assert.equal(cashCheckbox().props.status, 'checked');
    await act(async () => cashCheckbox().props.onPress());
    assert.equal(Boolean(cashCheckbox().props.disabled), false, 'A saved adjustment can be restored while correcting its original trade');
    await act(async () => cashCheckbox().props.onPress());
    assert.match(JSON.stringify(tree.toJSON()), /595\.00 EUR/);
  } finally {
    await act(async () => tree.unmount());
  }
});
