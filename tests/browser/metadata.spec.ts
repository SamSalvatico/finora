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
