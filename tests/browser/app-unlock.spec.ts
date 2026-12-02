import { test, expect, type Page } from '@playwright/test';
import { seed, fillTransaction } from './helpers.ts';

const pin = '123456';
async function setup(page: Page) {
  await page.getByLabel('New PIN', { exact: true }).fill(pin);
  await page.getByLabel('Confirm new PIN', { exact: true }).fill(pin);
  await page.getByRole('button', { name: 'Create PIN', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Transactions', exact: true })).toBeVisible();
}
async function unlock(page: Page, value = pin) {
  await page.getByLabel('PIN', { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
}
async function visibility(page: Page, visible: boolean) {
  await page.evaluate(value => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: value ? 'visible' : 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, visible);
}

test('setup and every reload block all frontend API traffic until PIN verification', async ({ page }) => {
  const calls: string[] = [];
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/')) calls.push(request.url()); });
  await page.clock.install();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Create your PIN' })).toBeVisible();
  await page.clock.fastForward(10_000);
  expect(calls).toEqual([]);
  await setup(page);
  expect(calls.length).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Unlock Finora' })).toBeVisible();
  const count = calls.length;
  await page.clock.fastForward(10_000);
  await unlock(page, '000000');
  await expect(page.getByRole('alert')).toContainText('Incorrect PIN');
  expect(calls).toHaveLength(count);
  await unlock(page);
  await expect(page.getByRole('heading', { name: 'Transactions', exact: true })).toBeVisible();
  expect(calls.length).toBeGreaterThan(count);
});

test('hidden pages stop requests, retain drafts, and require PIN only after 30 seconds', async ({ page, request }) => {
  const { a, i } = await seed(request, 'desktop-pin-draft');
  await page.goto('/'); await setup(page);
  await fillTransaction(page, a.name, i.name);
  await page.getByLabel('Quantity or nominal amount', { exact: true }).fill('987.12345');
  await page.getByRole('combobox', { name: 'Account', exact: true }).press('ArrowDown');
  await expect(page.getByRole('listbox', { name: 'Account matches' })).toBeVisible();
  await page.clock.install();
  const calls: string[] = [];
  page.on('request', request => { if (request.url().includes('/api/')) calls.push(request.url()); });
  await visibility(page, false);
  await expect(page.getByLabel('Quantity or nominal amount', { exact: true })).toBeHidden();
  await expect(page.getByRole('listbox', { name: 'Account matches' })).toBeHidden();
  await page.keyboard.press('Alt+n');
  const count = calls.length;
  await page.clock.fastForward(29_999);
  expect(calls).toHaveLength(count);
  await visibility(page, true);
  await expect(page.getByLabel('Quantity or nominal amount', { exact: true })).toHaveValue('987.12345');
  await visibility(page, false);
  const countAgain = calls.length;
  await page.clock.fastForward(30_000);
  await visibility(page, true);
  await expect(page.getByRole('heading', { name: 'Unlock Finora' })).toBeVisible();
  await page.clock.fastForward(10_000);
  expect(calls).toHaveLength(countAgain);
  await unlock(page);
  await expect(page.getByLabel('Quantity or nominal amount', { exact: true })).toHaveValue('987.12345');
});

test('tabs unlock independently; Lock now and PIN changes lock every tab', async ({ page, context }) => {
  await page.goto('/'); await setup(page);
  const other = await context.newPage(); await other.goto('/');
  await expect(other.getByRole('heading', { name: 'Unlock Finora' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Transactions', exact: true })).toBeVisible();
  await unlock(other);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Change PIN', exact: true }).click();
  await page.getByLabel('Current PIN', { exact: true }).fill(pin);
  await page.getByLabel('New PIN', { exact: true }).fill('654321');
  await page.getByLabel('Confirm new PIN', { exact: true }).fill('654321');
  await page.getByRole('button', { name: 'Save PIN', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Unlock Finora' })).toBeVisible();
  await expect(other.getByRole('heading', { name: 'Unlock Finora' })).toBeVisible();
  await unlock(other, '654321');
  await other.getByRole('button', { name: 'Settings', exact: true }).click();
  await other.getByRole('button', { name: 'Lock now', exact: true }).click();
  await expect(other.getByRole('heading', { name: 'Unlock Finora' })).toBeVisible();
  await unlock(page, '654321');
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();
});

test('cooldown survives reload and corrupt setup fails closed without API requests', async ({ page }) => {
  await page.goto('/'); await setup(page); await page.reload();
  for (let n = 0; n < 5; n++) {
    await unlock(page, '000000');
    await expect(page.getByRole('alert')).toContainText(n === 4 ? 'Too many attempts' : 'Incorrect PIN');
  }
  await page.reload();
  await expect(page.getByRole('button', { name: 'Unlock', exact: true })).toBeDisabled();
  await page.clock.install(); await page.clock.fastForward(30_000);
  await expect(page.getByRole('button', { name: 'Unlock', exact: true })).toBeEnabled();
  await page.evaluate(() => localStorage.setItem('financial-life.app-unlock.pin', '{broken'));
  const calls: string[] = [];
  page.on('request', request => { if (request.url().includes('/api/')) calls.push(request.url()); });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'App protection unavailable' })).toBeVisible();
  await page.clock.fastForward(10_000);
  expect(calls).toEqual([]);
  await page.evaluate(() => localStorage.removeItem('financial-life.app-unlock.pin'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Create your PIN' })).toBeVisible();
  expect(calls).toEqual([]);
});

test('a write that finishes after locking is not replayed and its draft stays intact', async ({ page, request }) => {
  const { a, i } = await seed(request, 'desktop-pin-interrupted');
  await page.goto('/'); await setup(page); await fillTransaction(page, a.name, i.name);
  await page.getByLabel('Note', { exact: true }).fill('retain interrupted draft');
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  let writes = 0;
  await page.route('**/api/transactions', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    writes++;
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  await page.getByRole('button', { name: 'Save transaction', exact: true }).click();
  await expect.poll(() => writes).toBe(1);
  await visibility(page, false); release();
  await visibility(page, true);
  await expect(page.getByRole('alert')).toContainText('Check the result');
  await expect(page.getByLabel('Note', { exact: true })).toHaveValue('retain interrupted draft');
  expect(writes).toBe(1);
});
