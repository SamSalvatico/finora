import { expect, type APIRequestContext, type Page } from "@playwright/test";

/** Use the real PIN flow so financial workflow tests keep exercising the access boundary. */
export async function unlockApp(page: Page) {
  const heading = page.getByRole('heading', { name: /^(Create your PIN|Unlock Finora)$/ });
  await expect(heading).toBeVisible();
  if (await page.getByLabel('New PIN', { exact: true }).isVisible()) {
    await page.getByLabel('New PIN', { exact: true }).fill('123456');
    await page.getByLabel('Confirm new PIN', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Create PIN', exact: true }).click();
  } else {
    await page.getByLabel('PIN', { exact: true }).fill('123456');
    await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  }
  await expect(heading).toBeHidden();
}
export async function openApp(page: Page) {
  await page.goto('/');
  await unlockApp(page);
}
export async function reloadApp(page: Page) {
  await page.reload();
  await unlockApp(page);
}
export async function seed(request: APIRequestContext, suffix: string) {
  const a = await (
    await request.post("/api/accounts", {
      data: { name: "Broker " + suffix, institution: "Bank", kind: "broker" },
    })
  ).json();
  const i = await (
    await request.post("/api/instruments", {
      data: {
        name: "ETF " + suffix,
        isin: "ISIN-" + suffix,
        assetType: "etf",
        quotation: "per-unit",
      },
    })
  ).json();
  return { a, i };
}
export async function pick(page: Page, label: string, value: string) {
  const input = page.getByRole("combobox", { name: label, exact: true });
  await input.fill(value);
  await expect(
    page
      .getByRole("listbox", { name: label + " matches" })
      .getByRole("option")
      .first(),
  ).toBeVisible();
  await input.press("ArrowDown");
  await input.press("Enter");
}
export async function fillTransaction(page: Page, a: string, i: string) {
  await expect(page.getByRole("heading", { name: "Transactions", exact: true })).toBeVisible();
  const add = page.getByRole("button", { name: "Add transaction", exact: true });
  if (await add.isVisible()) await add.click();
  await page.getByLabel("Date", { exact: true }).fill("01/01/2024");
  await pick(page, "Account", a);
  await pick(page, "Instrument", i);
  await page.getByLabel("Quantity or nominal amount").fill("10");
  await page.getByLabel("Quote", { exact: true }).fill("5");
  await page.getByLabel("Fee", { exact: true }).fill("7");
  const optional = page.getByText("Reference and note (optional)", { exact: true });
  if (await optional.isVisible() && !(await page.getByLabel("Note", { exact: true }).isVisible())) await optional.click();
}
