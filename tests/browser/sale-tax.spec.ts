import { expect, test } from "./fixtures.ts";
import { fillTransaction, openApp, seed } from "./helpers.ts";

test("sale tax estimates survive a filtered save, retry, and current rate changes", async ({ page, request }, info) => {
  const { a, i } = await seed(request, "sale-tax");
  const buy = await request.post("/api/transactions", { data: {
    accountId: a.id, instrumentId: i.id, date: "2024-01-01", action: "buy", quantity: "1", quote: "10", fee: "0",
  } });
  expect(buy.status()).toBe(201);
  await openApp(page);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const rates = page.getByRole("region", { name: "Sale tax rates", exact: true });
  await rates.getByLabel("ETF (%)", { exact: true }).fill("26");
  await rates.getByRole("button", { name: "Save rates" }).click();
  await expect(rates.getByText("Sale tax rates saved.")).toBeVisible();
  await rates.screenshot({ path: info.outputPath("sale-tax-rates.png") });
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search saved transactions" }).fill("no matching sale");
  await fillTransaction(page, a.name, i.isin);
  await page.getByLabel("Action", { exact: true }).selectOption("sell");
  await page.getByLabel("Date", { exact: true }).fill("02/01/2024");
  await page.getByLabel("Quantity or nominal amount").fill("1");
  await page.getByLabel("Quote", { exact: true }).fill("15");
  await page.getByLabel("Fee", { exact: true }).fill("0");
  await page.getByLabel("Total received", { exact: true }).fill("15");
  const path = "**/api/transactions/*/sale-tax-estimate";
  await page.route(path, route => route.fulfill({ status: 503, json: { code: "server", errors: [{ message: "Estimate read unavailable" }] } }));
  await page.getByRole("button", { name: "Save and add another", exact: true }).click();
  const estimate = page.getByRole("region", { name: "Estimated sale tax", exact: true });
  await expect(page.getByText("Saved. This record is hidden by the table filters.")).toBeVisible();
  await expect(estimate.getByText("Could not load estimated sale tax.")).toBeVisible();
  await page.unroute(path);
  await estimate.getByRole("button", { name: "Retry estimate" }).click();
  await expect(estimate).toContainText("1.30 EUR");
  await expect(estimate).toContainText("Broker settlement");
  await estimate.screenshot({ path: info.outputPath("saved-sale-tax-estimate.png") });
  const records = (await (await request.get(`/api/transactions?instrumentId=${i.id}`)).json()) as { action: string }[];
  expect(records.filter(row => row.action === "sell")).toHaveLength(1);

  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await rates.getByLabel("ETF (%)", { exact: true }).fill("30");
  await rates.getByRole("button", { name: "Save rates" }).click();
  await expect(rates.getByText("Sale tax rates saved.")).toBeVisible();
  await page.getByRole("button", { name: "Accounts & instruments", exact: true }).click();
  await page.getByRole("row").filter({ hasText: i.name }).getByRole("button", { name: "Edit instrument", exact: true }).click();
  await expect(page.getByText("The asset type default is 30%.")).toBeVisible();
  await page.getByLabel("Sale tax rate override (%)", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save instrument", exact: true }).click();
  await expect(page.getByText("Saved instrument", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await page.getByRole("button", { name: "Reset filters", exact: true }).click();
  await page.getByRole("table", { name: "Saved transactions" }).getByRole("row").filter({ hasText: i.name }).filter({ hasText: "Sell" }).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(estimate).toContainText("0.00 EUR");
  await expect(estimate).toContainText("Instrument override");
  await page.setViewportSize({ width: 390, height: 844 });
  await estimate.screenshot({ path: info.outputPath("saved-sale-tax-narrow.png") });
});

test("a sale with no configured rate opens the rate settings during a sync conflict", async ({ page, request }) => {
  const { a } = await seed(request, "sale-tax-unset");
  const instrument = await request.post("/api/instruments", { data: { name: "Sale tax unset fund", quotation: "per-unit", assetType: "fund" } });
  expect(instrument.status()).toBe(201);
  const { id } = await instrument.json();
  const trade = { accountId: a.id, instrumentId: id, date: "2024-01-01", quantity: "1", quote: "10", fee: "0" };
  for (const action of ["buy", "sell"]) expect((await request.post("/api/transactions", { data: { ...trade, action } })).status()).toBe(201);
  await page.route("**/api/sync/status", async route => {
    const response = await route.fetch();
    await route.fulfill({ json: { ...await response.json(), blocked: true } });
  });
  await openApp(page);
  await expect(page.getByText(/Sync needs a decision/)).toBeVisible();
  const sale = page.getByRole("row").filter({ hasText: "Sale tax unset fund" }).filter({ hasText: "Sell" });
  await expect(sale.getByRole("button", { name: "Edit", exact: true })).toBeDisabled();
  const estimateRequest = page.waitForRequest(req => req.url().endsWith("/sale-tax-estimate"));
  await sale.getByRole("button", { name: "View estimate", exact: true }).click();
  expect((await estimateRequest).method()).toBe("GET");
  await expect(page.getByText("Set a sale tax rate to see an estimate")).toBeVisible();
  await page.getByRole("button", { name: "Open sale tax rates" }).click();
  await expect(page.getByRole("heading", { name: "Sale tax rates" })).toBeFocused();
});
