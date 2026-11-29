import { test, expect } from "@playwright/test";
import { seed } from "./helpers.ts";

test("metadata table filters reset independently and support assigned or unassigned brokers", async ({ page, request }) => {
  const { a, i } = await seed(request, "metadata-filters");
  await request.post("/api/instruments", { data: { name: "Assigned metadata-filters", assetType: "etf", quotation: "per-unit", defaultBrokerId: a.id } });
  await page.goto("/");
  await page.getByRole("button", { name: "Accounts & instruments", exact: true }).click();
  const accounts = page.getByRole("group", { name: "Accounts table controls", exact: true });
  const instruments = page.getByRole("group", { name: "Instruments table controls", exact: true });
  await accounts.getByRole("searchbox", { name: "Search accounts", exact: true }).fill(a.name);
  await instruments.getByRole("searchbox", { name: "Search instruments", exact: true }).fill("metadata-filters");
  await instruments.getByText("Filters", { exact: true }).click();
  await instruments.getByLabel("Instruments Default broker: " + a.name, { exact: true }).check();
  await expect(page.getByRole("table", { name: "Instruments", exact: true }).locator("tbody tr")).toHaveCount(1);
  await instruments.getByLabel("Instruments Default broker: Unassigned", { exact: true }).check();
  await expect(page.getByRole("table", { name: "Instruments", exact: true }).locator("tbody tr")).toHaveCount(2);
  await accounts.getByRole("button", { name: "Reset filters", exact: true }).click();
  await expect(instruments.getByRole("searchbox", { name: "Search instruments", exact: true })).toHaveValue("metadata-filters");
  const row = page.getByRole("table", { name: "Instruments", exact: true }).getByRole("row").filter({ hasText: i.name });
  await row.getByText("CSV ID", { exact: true }).click();
  await expect(row.locator("code")).toHaveText(i.id);
  await expect(row.getByRole("button", { name: "Edit instrument", exact: true })).toBeEnabled();
});

test("saved table controls retain invalid criteria and reset filters independently of sort", async ({ page, request }) => {
  const { a, i } = await seed(request, "table-controls");
  for (const [quote, ref] of [["10", "large"], ["2", "small"]]) {
    expect((await request.post("/api/transactions", { data: { accountId: a.id, instrumentId: i.id, date: "2024-01-01", action: "buy", quantity: "1", quote, fee: "0", transactionRef: ref } })).ok()).toBeTruthy();
  }
  await page.goto("/");
  const controls = page.getByRole("group", { name: "Saved transactions table controls", exact: true });
  const table = page.getByRole("table", { name: "Saved transactions" });
  await controls.getByRole("searchbox").fill(i.name);
  await table.getByRole("button", { name: "Quote", exact: true }).click();
  await expect(table.locator("tbody tr").first()).toContainText("small");
  await controls.getByText("Filters", { exact: true }).click();
  await controls.getByLabel("Saved transactions Quote minimum", { exact: true }).fill("5");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await controls.getByLabel("Saved transactions Quote minimum", { exact: true }).fill("bad");
  await expect(controls).toContainText("previous valid criterion");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table.getByRole("button", { name: "Move earlier" })).toBeDisabled();
  await controls.getByRole("button", { name: "Reset filters", exact: true }).click();
  await expect(controls.getByRole("searchbox", { name: "Search saved transactions", exact: true })).toHaveValue("");
  await expect(table.getByRole("columnheader", { name: "Quote", exact: true })).toHaveAttribute("aria-sort", "ascending");
  await expect(table.getByRole("button", { name: "Move earlier" }).first()).toBeDisabled();
  await controls.getByRole("button", { name: "Restore default order" }).click();
  await expect(table.getByRole("button", { name: "Move earlier" }).first()).toBeEnabled();
});

test("each entry view retains its own query during navigation and resets on reload", async ({ page, request }) => {
  const { a, i } = await seed(request, "table-navigation");
  await request.post("/api/transactions", { data: { accountId: a.id, instrumentId: i.id, date: "2024-01-01", action: "buy", quantity: "1", quote: "3", fee: "0" } });
  await request.post("/api/cash", { data: { accountId: a.id, date: "2024-01-01", balance: "9" } });
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search saved transactions", exact: true }).fill("no-transactions-match");
  await expect(page.getByText("No matching records", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search saved prices", exact: true }).fill(i.name);
  await page.getByRole("button", { name: "Cash snapshots", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search saved cash snapshots", exact: true }).fill(a.name);
  await page.getByRole("button", { name: "Transactions", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search saved transactions", exact: true })).toHaveValue("no-transactions-match");
  await page.getByRole("button", { name: "Prices", exact: true }).click();
  await expect(page.getByRole("searchbox", { name: "Search saved prices", exact: true })).toHaveValue(i.name);
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search saved transactions", exact: true })).toHaveValue("");
});

test("an edited transaction that leaves the result set explains its disappearance", async ({ page, request }) => {
  const { a, i } = await seed(request, "table-hidden-edit");
  await request.post("/api/transactions", { data: { accountId: a.id, instrumentId: i.id, date: "2024-01-01", action: "buy", quantity: "1", quote: "3", fee: "0", transactionRef: "visible-filter-ref" } });
  await page.goto("/");
  const search = page.getByRole("searchbox", { name: "Search saved transactions", exact: true });
  await search.fill("visible-filter-ref");
  await page.getByRole("table", { name: "Saved transactions" }).getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Transaction reference", { exact: true }).fill("changed-ref");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("hidden by the table filters");
  await expect(page.getByText("No matching records", { exact: true })).toBeVisible();
  await expect(search).toHaveValue("visible-filter-ref");
  await expect(page.getByRole("button", { name: "Add transaction", exact: true })).toBeFocused();
});
