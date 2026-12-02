import { test, expect } from '@playwright/test';
import { openApp, seed } from './helpers.ts';

// Review captures and interaction checks use only the test server's temporary ledger.
test('Signal preserves table context, record details, and narrow navigation', async ({ page, request }) => {
  const {a,i}=await seed(request,'signal');
  for (const [date,quantity] of [['2026-11-29','12.125'],['2026-11-30','8']]) {
    const result=await request.post('/api/transactions',{data:{accountId:a.id,instrumentId:i.id,date,action:'buy',quantity,quote:'102.40',fee:'2',transactionRef:'signal-'+date}});
    expect(result.ok()).toBeTruthy();
  }
  await openApp(page);
  await expect(page.getByRole('navigation')).toContainText('Portfolio');
  await expect(page.getByRole('navigation')).toContainText('Records');
  await expect(page.getByRole('navigation')).toContainText('Data');
  await page.getByRole('searchbox',{name:'Search saved transactions'}).fill(i.name);
  const table=page.getByRole('table',{name:'Saved transactions'});
  const row=table.locator('tbody tr').first();
  await row.getByRole('button',{name:'Edit',exact:true}).click();
  await expect(page.getByLabel('Quantity or nominal amount')).toHaveValue('12.125');
  await expect(row).toHaveClass('selected-record');
  const panel=page.locator('#transactions-editor');
  const panelBox=(await panel.boundingBox())!,tableBox=(await table.boundingBox())!;
  expect(panelBox.x).toBeGreaterThan(tableBox.x);
  expect(panelBox.y).toBeLessThan(tableBox.y + tableBox.height);
  expect(panelBox.y + panelBox.height).toBeGreaterThan(tableBox.y);
  await page.screenshot({path:'.impeccable/review/signal-desktop-editor.png',fullPage:true,animations:"disabled"});
  await page.keyboard.press('Escape');
  await row.locator('.row-more > summary').click();
  await expect(row.getByRole('button',{name:'Delete',exact:true})).toBeVisible();
  await expect(row.getByRole('button',{name:'Move earlier'})).toBeDisabled();
  await page.getByRole('button',{name:'More columns',exact:true}).click();
  await expect(table.getByRole('columnheader',{name:'Date',exact:true})).toBeVisible();
  await expect(row).toContainText('signal-2026-11-29');
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Menu',exact:true}).click();
  await expect(page.getByRole('button',{name:'Sync',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Automatic pricing',exact:true})).toBeVisible();
  await page.screenshot({path:'.impeccable/review/signal-narrow-navigation.png',fullPage:true,animations:"disabled"});
  await page.getByRole('button',{name:'Transactions',exact:true}).click();
  await page.getByRole('button',{name:'Fewer columns',exact:true}).click();
  await page.getByLabel('Sort transactions',{exact:true}).selectOption('quantity');
  await expect(table.locator('tbody tr').first()).toContainText('8.00');
  await page.screenshot({path:'.impeccable/review/signal-narrow-records.png',fullPage:true,animations:"disabled"});
  await table.locator('tbody tr').first().getByRole('button',{name:'Edit',exact:true}).click();
  await expect(page.getByLabel('Date',{exact:true})).toBeFocused();
  await page.screenshot({path:'.impeccable/review/signal-narrow-editor.png',fullPage:true,animations:"disabled"});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
