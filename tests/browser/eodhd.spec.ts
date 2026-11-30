import { test, expect } from "@playwright/test";

test("automatic pricing starts unselected and asks before replacing an existing price", async ({page,request}) => {
 const instrument = await (await request.post("/api/instruments",{data:{name:"EOD sample",assetType:"etf",quotation:"per-unit",eodhdTicker:"SAMPLE",eodhdExchange:"MI",eodhdQuotationConfirmed:true}})).json();
 let commits=0;
 await page.route("**/api/eodhd/status", route=>route.fulfill({json:{configured:true}}));
 await page.route("**/api/eodhd/fetch", route=>route.fulfill({json:[{instrumentId:instrument.id,status:"success",quote:"12"}]}));
 await page.route("**/api/eodhd/review", route=>route.fulfill({json:{token:"token",rows:[{instrumentId:instrument.id,name:"EOD sample",ticker:"SAMPLE",exchange:"MI",date:"2026-11-20",quote:"12",existing:"10",action:"replace",quotation:"per-unit"}]}}));
 await page.route("**/api/eodhd/commit", route=>{ commits++; return route.fulfill({json:{saved:1}}); });
 await page.goto("/"); await page.getByRole("button",{name:"Automatic pricing"}).click();
 const picker=page.getByRole("checkbox",{name:/EOD sample/}); await expect(picker).not.toBeChecked();
 await page.getByLabel("Price date", { exact: true }).fill("2026-11-20"); await page.getByRole("button",{name:"Select all",exact:true}).click(); await expect(picker).toBeChecked();
 await page.getByRole("button",{name:"Fetch prices",exact:true}).click();
 await expect(page.getByText("10",{exact:true})).toBeVisible();
 const replace=page.getByRole("checkbox",{name:"Replace existing price"}); await expect(replace).not.toBeChecked();
 await expect(page.getByRole("button",{name:"Save selected prices"})).toBeDisabled();
 await replace.check(); await page.getByRole("button",{name:"Save selected prices"}).click();
 await expect(page.getByRole("status").filter({hasText:"Saved 1"})).toBeVisible(); expect(commits).toBe(1);
});

test("automatic pricing defaults to the previous local calendar day", async ({page}) => {
 await page.clock.setFixedTime(new Date(2027, 0, 1, 12));
 await page.goto("/");
 await page.getByRole("button",{name:"Automatic pricing"}).click();
 await expect(page.getByLabel("Price date", { exact: true })).toHaveValue("2026-12-31");
 await page.getByLabel("Price date", { exact: true }).fill("2027-01-01");
 await expect(page.getByLabel("Price date", { exact: true })).toHaveValue("2027-01-01");
});
