import { test, expect } from "@playwright/test";
import { seed } from "./helpers.ts";

test("unsaved account and instrument forms survive navigation", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Accounts & instruments" }).click();
  await page.getByLabel("Account name").fill("Draft bank");
  await page.getByLabel("Institution").fill("Draft institution");
  await page.getByLabel("Instrument name").fill("Draft bond");
  await page.getByLabel("ISIN", { exact: true }).fill("ie00Draft123");
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  await page.getByRole("button", { name: "Accounts & instruments" }).click();
  await expect(page.getByLabel("Account name")).toHaveValue("Draft bank");
  await expect(page.getByLabel("Institution")).toHaveValue("Draft institution");
  await expect(page.getByLabel("Instrument name")).toHaveValue("Draft bond");
  await expect(page.getByLabel("ISIN", { exact: true })).toHaveValue(
    "ie00Draft123",
  );
});

test("metadata edits retain their record IDs across navigation", async ({
  page,
  request,
}) => {
  const { a, i } = await seed(request, "metadata-edits");
  await page.goto("/");
  await page.getByRole("button", { name: "Accounts & instruments" }).click();
  await page
    .getByRole("row")
    .filter({ hasText: a.name })
    .getByRole("button", { name: "Edit account", exact: true })
    .click();
  await page.getByLabel("Institution").fill("Corrected institution");
  await page
    .getByRole("row")
    .filter({ hasText: i.name })
    .getByRole("button", { name: "Edit instrument", exact: true })
    .click();
  await page.getByLabel("Instrument name").fill("Corrected metadata fund");
  await page
    .getByRole("button", { name: "Cash snapshots", exact: true })
    .click();
  await page.getByRole("button", { name: "Accounts & instruments" }).click();
  await expect(page.getByLabel("Institution")).toHaveValue(
    "Corrected institution",
  );
  await expect(page.getByLabel("Instrument name")).toHaveValue(
    "Corrected metadata fund",
  );
  await expect(
    page.getByRole("button", { name: "Cancel account edit" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cancel instrument edit" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save account", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved account");
  await page
    .getByRole("button", { name: "Save instrument", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Saved instrument");
  const accounts = await (await request.get("/api/accounts")).json();
  const instruments = await (await request.get("/api/instruments")).json();
  expect(accounts.find((row: any) => row.id === a.id).institution).toBe(
    "Corrected institution",
  );
  expect(instruments.find((row: any) => row.id === i.id).name).toBe(
    "Corrected metadata fund",
  );
  expect(accounts.filter((row: any) => row.name === a.name)).toHaveLength(1);
  expect(
    instruments.filter((row: any) => row.name === "Corrected metadata fund"),
  ).toHaveLength(1);
});

test("instrument exposure options follow asset type and survive saving and editing", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Accounts & instruments", exact: true }).click();
  const type = page.getByRole("combobox", { name: "Asset type", exact: true }), exposure = page.getByRole("combobox", { name: "Exposure", exact: true });
  await exposure.selectOption("money-market");
  await type.selectOption("stock");
  await expect(exposure).toHaveValue("equity");
  await expect(exposure.locator("option")).toHaveText(["Equity"]);
  await type.selectOption("bond");
  await expect(exposure).toHaveValue("unspecified");
  await expect(exposure.locator("option")).toHaveText(["Unspecified", "Government bonds", "Corporate bonds", "Mixed", "Other"]);
  await type.selectOption("etf");
  await exposure.selectOption("corporate-bonds");
  await page.getByLabel("Instrument name").fill("Classified ETF");
  await page.getByRole("button", { name: "Save instrument", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Saved instrument");
  const row = page.getByRole("row").filter({ hasText: "Classified ETF" });
  await expect(row).toContainText("Corporate bonds");
  await row.getByRole("button", { name: "Edit instrument", exact: true }).click();
  await expect(exposure).toHaveValue("corporate-bonds");
  await type.selectOption("stock");
  await page.getByLabel("Instrument name").fill("Classified stock");
  await page.getByRole("button", { name: "Save instrument", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: "Classified stock" })).toContainText("Equity");
  await page.reload();
  await page.getByRole("button", { name: "Accounts & instruments", exact: true }).click();
  await page.getByRole("row").filter({ hasText: "Classified stock" }).getByRole("button", { name: "Edit instrument", exact: true }).click();
  await expect(type).toHaveValue("stock"); await expect(exposure).toHaveValue("equity");
  const instruments = await (await request.get("/api/instruments")).json();
  const stock = instruments.find((i: any) => i.name === "Classified stock");
  const account = await (await request.post("/api/accounts", { data: { name: "Stock broker", institution: "Bank", kind: "broker", holdsCash: false } })).json();
  await request.post("/api/transactions", { data: { accountId: account.id, instrumentId: stock.id, date: "2026-01-01", action: "buy", quantity: "2", quote: "3", fee: "0" } });
  await request.post("/api/prices", { data: { instrumentId: stock.id, date: "2026-01-01", quote: "4" } });
  await page.reload();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await page.getByLabel("Report account").selectOption(account.id);
  await page.getByLabel("Report asset type").selectOption("stock");
  await page.getByLabel("From date").fill("01/01/2026");
  await page.getByLabel("To date").fill("02/01/2026");
  await page.getByRole("button", { name: "Update reports", exact: true }).click();
  await expect(page.getByRole("table", { name: "Dated holdings" })).toContainText("Classified stock");
  await expect(page.locator(".totals strong").first()).toHaveText("8.00 EUR");
});
