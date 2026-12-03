# Your first Finora report

This walkthrough uses one fictional broker, five ETF units, and a cash snapshot. The final report shows **780.00 EUR** in total financial assets.

## Start with an empty database

Install Node.js 26.13 or later and pnpm 12.18.0. Use a fresh clone so the fictional records stay in their own database.

```sh
git clone https://github.com/SamSalvatico/finora.git finora-demo
cd finora-demo
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

Leave the server running. In a second terminal, open the same `finora-demo` directory and run this command.

```sh
node apps/api/src/access-cli.ts setup --database "$PWD/data/financial-life.sqlite"
```

Open the private URL printed by the command and create a six-digit PIN. If the link expires, run the setup command again. After setup, use `http://127.0.0.1:3000` to reopen the app.

## Enter the fictional records

1. Open **Accounts & instruments**. In the account form, set **Account name** to `Demo broker`, **Institution** to `Example Finance`, and **Account kind** to **Broker**. Leave **This account holds cash** selected and choose **Save account**.
2. In the instrument form, set **Instrument name** to `Demo World ETF`. Choose **ETF** for **Asset type**, **Equity** for **Exposure**, and **EUR per unit** for **Quotation convention**. Choose **Save instrument**.
3. Open **Transactions**. Enter `01/11/2026` for **Date**. Select `Demo broker` and `Demo World ETF` from their search results. Choose **Buy**, enter `5` for **Quantity or nominal amount**, `100` for **Quote**, and `0` for **Fee**. Save the transaction. Finora also records the purchase quote as the price for that date.
4. Open **Prices**. Enter `02/11/2026`, select `Demo World ETF`, enter `110` for **Quote**, and save the price.
5. Open **Cash snapshots**. Enter `01/11/2026`, select `Demo broker`, enter `230` for **Balance**, and save the cash snapshot. This is the broker's end-of-day cash balance after the purchase.

If a form is closed, use its **Add** button to open it. Dates use `DD/MM/YYYY`.

## Check the result

Open **Reports**. Set **From** to `01/11/2026` and **To** to `02/11/2026`. Select **Update reports**.

Check **Tracked financial assets** at the top. To see the investment and cash amounts, open **Holdings and source observations** and find `02/11/2026` in **Underlying observations**.

| Report value | Expected amount |
| --- | ---: |
| Investment value | 550.00 EUR |
| Cash | 230.00 EUR |
| Total financial assets | **780.00 EUR** |

![Finora Reports with the expected total and asset history](images/first-report.png)

Stop the server with Ctrl+C in the first terminal. The demo records stay in `finora-demo/data/financial-life.sqlite`. Use a separate clone or a [different database path](../README.md#run-locally) for personal records.

If you got stuck, tell us which step caused trouble in [GitHub Issues](https://github.com/SamSalvatico/finora/issues). Include your operating system and what you saw. Use fictional data in any screenshot or example.
