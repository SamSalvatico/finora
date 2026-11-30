import { test, expect, type Page } from "@playwright/test";
const base = {
  enrolled: false,
  blocked: false,
  phase: "not-connected",
  message: "Financial synchronization is not connected",
  lastSyncAt: null,
  lastError: null,
  pendingChanges: 0,
  pendingUploads: 0,
  connection: null,
  details: null,
  frontier: [],
};
const connection = {
  version: 1,
  datasetId: "fictional-dataset",
  folderId: "fictional-folder",
  webClientId: "123-fictional.apps.googleusercontent.com",
};
const record = { table: "accounts", key: ["fictional-account"] };
const versions = [
  {
    batchId: "a".repeat(64),
    rows: [
      {
        id: "fictional-account",
        name: "Desktop version",
        institution: "Bank",
        kind: "broker",
        holds_cash: 1,
        tracking_start: null,
        tracking_end: null,
      },
    ],
  },
  { batchId: "b".repeat(64), rows: null },
];
async function setup(
  page: Page,
  state: Record<string, unknown>,
  handler?: (action: string, body: any) => unknown,
) {
  await page.route("**/api/sync/**", async (route) => {
    const action = new URL(route.request().url()).pathname.replace(
      "/api/sync/",
      "",
    );
    let result: unknown;
    if (action === "status") result = state;
    else if (action === "recoveries") result = [];
    else if (action === "resolution")
      result = {
        token: "frontier-a",
        kind: "records",
        blocked: true,
        conflicts: [{ record, versions }],
        records: { local: {}, observed: [] },
        message: "Concurrent financial record changes",
      };
    else result = handler?.(action, route.request().postDataJSON());
    if (result instanceof Error)
      await route.fulfill({
        status: 409,
        json: { code: "sync_failed", errors: [{ message: result.message }] },
      });
    else await route.fulfill({ json: result ?? {} });
  });
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Menu", exact: true, includeHidden: true });
  await expect(menu).toBeAttached();
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Sync", exact: true }).click();
}
test("desktop enrollment confirms secret retention and exports a secret-free connection", async ({
  page,
}) => {
  const state = { ...base };
  let confirmed = false;
  await setup(page, state, (action, body) => {
    if (action === "enroll/preview") {
      Object.assign(state, {
        phase: "preparing",
        message: "Save the recovery secret separately before publishing",
      });
      return {
        token: "preview",
        secret: "fictional-recovery-secret-12345678",
        connection,
      };
    }
    if (action === "enroll/confirm") {
      expect(body.suffix).toBe("12345678");
      confirmed = true;
      Object.assign(state, {
        enrolled: true,
        connection,
        phase: "up-to-date",
        message: "Exchanged the changes observed during this operation",
      });
      return state;
    }
  });
  await expect(
    page.getByRole("button", { name: "Sync now", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Prepare desktop enrollment" })
    .click();
  await page.screenshot({
    path: ".impeccable/review/sync-enrollment-desktop.png",
    fullPage: true,
  });
  const publish = page.getByRole("button", {
    name: "Confirm retention and publish",
  });
  await expect(publish).toBeDisabled();
  await page
    .getByLabel("I saved the complete recovery secret separately.")
    .check();
  await page.getByLabel("Last eight characters").fill("12345678");
  await publish.click();
  await expect(
    page.getByRole("heading", { name: "Observed changes exchanged" }),
  ).toBeVisible();
  expect(confirmed).toBe(true);
  await expect(page.locator("[data-private]")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export connection file" }).click();
  expect((await download).suggestedFilename()).toBe(
    "financial-life-sync-connection.json",
  );
  expect(
    await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    ),
  ).not.toContain("fictional-recovery-secret");
});
test("conflicts retain failed corrections and permit financial browsing and export", async ({
  page,
}) => {
  await setup(
    page,
    {
      ...base,
      enrolled: true,
      blocked: true,
      phase: "conflict",
      message: "Resolve the complete conflicting records before editing",
      reason: "Concurrent financial record changes",
      connection,
    },
    (action) =>
      action === "resolve"
        ? new Error(
            "The conflict frontier changed. Review current versions again.",
          )
        : {},
  );
  await page.getByRole("button", { name: "Review current conflicts" }).click();
  await expect(
    page.getByText("Desktop version", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("This version deletes the complete record."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Use version 1 for record 1" })
    .click();
  await page.screenshot({
    path: ".impeccable/review/sync-conflict-desktop.png",
    fullPage: true,
  });
  const draft = page.getByLabel("Complete record corrections (JSON)");
  const value = await draft.inputValue();
  await page
    .getByRole("button", { name: "Validate and save resolution" })
    .click();
  await expect(page.getByRole("alert")).toContainText("frontier changed");
  await expect(draft).toHaveValue(value);
  await page
    .getByRole("button", { name: "Accounts & instruments", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: /^(?:Add account|Hide account form)$/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Reports", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Reports", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Download backup", exact: true }),
  ).toBeEnabled();
  await page.reload();
  await page.getByRole("button", { name: "Sync", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Conflicts need review" }),
  ).toBeVisible();
});
test("joining requires a preview and explicit recovery-copy confirmation", async ({
  page,
}) => {
  let applies = 0;
  await setup(page, { ...base }, (action, body) => {
    if (action === "join/preview")
      return {
        token: "join-preview",
        replacing: true,
        counts: { accounts: 2, review_dependencies: 4 },
      };
    if (action === "join/confirm") {
      expect(body.confirmed).toBe(true);
      applies++;
      return base;
    }
  });
  await page
    .getByLabel("Connection JSON", { exact: true })
    .fill(JSON.stringify(connection));
  await page
    .getByLabel("Recovery secret", { exact: true })
    .fill("fictional-secret");
  await page.getByRole("button", { name: "Preview shared dataset" }).click();
  await expect(
    page.getByRole("heading", { name: "Confirm dataset replacement" }),
  ).toBeVisible();
  const apply = page.getByRole("button", {
    name: "Confirm replacement",
    exact: true,
  });
  await expect(apply).toBeDisabled();
  expect(applies).toBe(0);
  await page
    .getByLabel("Retain a recovery copy and replace this device’s dataset.")
    .check();
  await apply.click();
  expect(applies).toBe(1);
});

test("Sync layout remains readable at compact width", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await setup(page, {
    ...base,
    enrolled: true,
    blocked: true,
    phase: "conflict",
    message: "Resolve the complete conflicting records before editing",
    reason: "Concurrent financial record changes",
    connection,
  });
  await page.getByRole("button", { name: "Review current conflicts" }).click();
  await expect(
    page.getByLabel("Complete record corrections (JSON)"),
  ).toBeVisible();
  await page.screenshot({
    path: ".impeccable/review/sync-conflict-compact.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
