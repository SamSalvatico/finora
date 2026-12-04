import { openApp } from "./helpers.ts";
import { test, expect } from "./fixtures.ts";

test("instrument provider disclosure works with the keyboard and preserves configuration and CSV IDs", async ({ page, request }) => {
  const instrument = await (await request.post("/api/instruments", { data: {
    name: "Disclosure ETF", assetType: "etf", quotation: "per-unit",
    eodhdTicker: "DISC", eodhdExchange: "MI", eodhdQuotationConfirmed: true,
  } })).json();
  await openApp(page);
  await page.getByRole("button", { name: "Instruments", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "Disclosure ETF" });
  await expect(row.getByText(instrument.id, { exact: true })).toBeHidden();
  await row.getByText("CSV ID", { exact: true }).click();
  await expect(row.getByText(instrument.id, { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Edit instrument", exact: true }).click();
  const disclosure = page.locator("summary").filter({ hasText: "EODHD provider" });
  await expect(disclosure).toContainText("DISC.MI");
  await expect(page.getByLabel("EODHD ticker", { exact: true })).toBeHidden();
  await disclosure.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("EODHD ticker", { exact: true })).toHaveValue("DISC");
  await expect(page.getByRole("checkbox", { name: /I confirm the EODHD/ })).toBeChecked();
  await page.getByLabel("Instrument name").fill("Disclosure ETF updated");
  await disclosure.press("Enter");
  await page.getByRole("button", { name: "Save instrument", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved instrument");
  const saved = (await (await request.get("/api/instruments")).json()).find((i: any) => i.id === instrument.id);
  expect(saved.eodhdTicker).toBe("DISC");
  expect(saved.eodhdQuotationConfirmed).toBe(true);
});

test("empty automatic pricing leads to instrument configuration without irrelevant selection controls", async ({ page, request }) => {
  const instrument = await request.post("/api/instruments", {
    data: { name: "Unconfigured ETF", assetType: "etf", quotation: "per-unit" },
  });
  expect(instrument.status()).toBe(201);
  const record = await instrument.json();
  await page.route("**/api/instruments", route => route.fulfill({ json: [record] }));
  await page.route("**/api/eodhd/status", route => route.fulfill({ json: { configured: true } }));
  await openApp(page);
  await page.getByRole("button", { name: "Automatic pricing", exact: true }).click();
  await expect(page.getByRole("button", { name: "Select all", exact: true })).toBeHidden();
  await page.getByRole("button", { name: "Configure instruments", exact: true }).press("Enter");
  await expect(page.getByRole("heading", { name: "Instruments", exact: true, level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Saved instruments", exact: true })).toBeFocused();
  await expect(page.locator("summary").filter({ hasText: "EODHD provider" })).toBeVisible();
});

test("pricing distinguishes status loading, unavailable configuration, and recoverable errors", async ({ page }) => {
  let statusCalls = 0;
  let completeCheck!: () => void;
  const connectionCheck = new Promise<void>(resolve => { completeCheck = resolve; });
  await page.route("**/api/eodhd/status", async route => {
    statusCalls++;
    if (statusCalls === 1) {
      await route.fulfill({ status: 500, json: { errors: [{ message: "Temporary provider status failure" }] } });
    } else {
      await connectionCheck;
      await route.fulfill({ json: { configured: false } });
    }
  });
  await openApp(page);
  await page.getByRole("button", { name: "Automatic pricing", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Temporary provider status failure");
  await page.getByRole("button", { name: "Retry connection check", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Checking the pricing connection…");
  await expect(page.getByText("EODHD API key is not configured.", { exact: true })).toBeHidden();
  completeCheck();
  await expect(page.getByText("EODHD API key is not configured.", { exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toBeHidden();
});

test("pricing fetch errors retain selection and allow a retry with dated source values", async ({ page, request }) => {
  const instrument = await (await request.post("/api/instruments", { data: {
    name: "Retry pricing ETF", assetType: "etf", quotation: "per-unit",
    eodhdTicker: "RETRY", eodhdExchange: "MI", eodhdQuotationConfirmed: true,
  } })).json();
  await page.route("**/api/eodhd/status", route => route.fulfill({ json: { configured: true } }));
  let fetches = 0;
  await page.route("**/api/eodhd/fetch", route => {
    fetches++;
    return fetches === 1
      ? route.fulfill({ status: 503, json: { errors: [{ message: "Provider is unavailable" }] } })
      : route.fulfill({ json: [{ instrumentId: instrument.id, status: "success", quote: "12.5" }] });
  });
  await page.route("**/api/eodhd/review", route => route.fulfill({ json: { token: "review", rows: [{
    instrumentId: instrument.id, name: instrument.name, ticker: "RETRY", exchange: "MI",
    date: "2026-11-20", quote: "12.5", existing: null, action: "create", quotation: "per-unit",
  }] } }));
  await openApp(page);
  await page.getByRole("button", { name: "Automatic pricing", exact: true }).click();
  const picker = page.getByRole("checkbox", { name: /Retry pricing ETF/ });
  await picker.check();
  await page.getByLabel("Price date", { exact: true }).fill("2026-11-20");
  await page.getByRole("button", { name: "Fetch prices", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Provider is unavailable");
  await expect(picker).toBeChecked();
  await page.getByRole("button", { name: "Fetch prices", exact: true }).click();
  await expect(page.getByRole("alert")).toBeHidden();
  await expect(page.getByRole("cell", { name: "20/11/2026", exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "Save price", exact: true })).toBeChecked();
});
