import { test, expect } from "@playwright/test";
import { seed } from "./helpers.ts";
test("reports show exact P&L, missing observations, and updated historical values", async ({
  page,
  request,
}) => {
  const { a, i } = await seed(request, "reports");
  for (const data of [
    { date: "2024-01-01", action: "buy", quantity: "10", quote: "5", fee: "7" },
    { date: "2024-02-01", action: "buy", quantity: "10", quote: "7", fee: "3" },
    { date: "2024-03-01", action: "sell", quantity: "5", quote: "8", fee: "0" },
  ])
    await request.post("/api/transactions", {
      data: { ...data, accountId: a.id, instrumentId: i.id, actualTotal: null },
    });
  await request.post("/api/prices", {
    data: { instrumentId: i.id, date: "2024-03-01", quote: "8" },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await page.getByLabel("Holdings date").fill("01/03/2024");
  await page.getByLabel("From date").fill("01/03/2024");
  await page.getByLabel("To date").fill("02/03/2024");
  await page.getByLabel("Report account").selectOption(a.id);
  await page.getByRole("button", { name: "Update reports" }).click();
  await expect(
    page.getByRole("table", { name: "Dated holdings" }),
  ).toContainText("22.50");
  await expect(
    page.getByRole("table", { name: "Dated holdings" }),
  ).toContainText("120.00");
  await expect(page.getByTestId("valuation-status")).toContainText(
    "Incomplete",
  );
  await expect(
    page.getByRole("table", { name: "Wealth observations" }),
  ).toContainText("Incomplete");
  await request.post("/api/cash", {
    data: { accountId: a.id, date: "2024-03-01", balance: "0" },
  });
  await page.getByRole("button", { name: "Update reports" }).click();
  await expect(page.getByTestId("valuation-status")).toContainText("Complete");
  await request.patch(`/api/prices/${i.id}/2024-03-01`, {
    data: { quote: "9" },
  });
  await page.getByRole("button", { name: "Update reports" }).click();
  await expect(
    page.getByRole("table", { name: "Dated holdings" }),
  ).toContainText("135.00");
  await expect(
    page.getByText(
      "Wealth change includes new savings; it is not investment return.",
    ),
  ).toBeVisible();
});

test("cash details and totals change together only when report filters are applied", async ({
  page,
  request,
}) => {
  const { a } = await seed(request, "applied-cash-filter");
  await request.post("/api/cash", {
    data: { accountId: a.id, date: "2024-01-01", balance: "100" },
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await page.getByLabel("Holdings date").fill("01/01/2024");
  await page.getByLabel("From date").fill("01/01/2024");
  await page.getByLabel("To date").fill("02/01/2024");
  await page.getByLabel("Report account").selectOption(a.id);
  await page.getByRole("button", { name: "Update reports" }).click();
  await expect(page.locator(".totals strong").first()).toHaveText("100.00 EUR");
  await expect(
    page.getByRole("table", { name: "Cash valuations" }),
  ).toContainText("100.00 EUR");
  await page.getByLabel("Include cash").uncheck();
  await expect(
    page.getByRole("table", { name: "Cash valuations" }),
  ).toContainText("100.00 EUR");
  await expect(page.locator(".totals strong").first()).toHaveText("100.00 EUR");
  await page.getByRole("button", { name: "Update reports" }).click();
  await expect(page.locator(".totals strong").first()).toHaveText("0.00 EUR");
  await expect(
    page.getByRole("table", { name: "Cash valuations" }),
  ).toHaveCount(0);
  await page.getByLabel("Include cash").check();
  await expect(
    page.getByRole("table", { name: "Cash valuations" }),
  ).toHaveCount(0);
  await expect(page.locator(".totals strong").first()).toHaveText("0.00 EUR");
  await page.getByRole("button", { name: "Update reports" }).click();
  await expect(
    page.getByRole("table", { name: "Cash valuations" }),
  ).toContainText("100.00 EUR");
  await expect(page.locator(".totals strong").first()).toHaveText("100.00 EUR");
});
