# Your first Vault In Time report

Use fictional data to create a report with **780.00 EUR** in tracked financial assets.

## Start with an empty database

Use the [local setup requirements](run-locally.md). Clone Vault In Time into a new directory for the fictional records.

```sh
git clone https://github.com/SamSalvatico/vault-in-time.git vault-in-time-demo
cd vault-in-time-demo
```

Follow the local setup guide from [Install dependencies](run-locally.md#install-dependencies) through **Set up the app PIN**. Use the `vault-in-time-demo` directory in both terminals.

## Enter the fictional records

Use **Add** if a form is closed. Select account and instrument names from the search results.

1. Open **Accounts** under **Manage**. Enter `Demo broker` for **Account name**. Enter `Example Finance` for **Institution**. Set **Account kind** to **Broker**. Leave **This account holds cash** selected. Select **Save account**.
2. Open **Instruments** under **Manage**. Enter `Demo World ETF` for **Instrument name**. Set **Asset type** to **ETF**. Set **Exposure** to **Equity**. Set **Quotation convention** to **EUR per unit**. Select **Save instrument**.
3. Open **Transactions**. Set **Date** to `01/11/2026`. Select `Demo broker` and `Demo World ETF`. Set **Action** to **Buy**. Enter `5` for **Quantity or nominal amount**. Enter `100` for **Quote**. Enter `0` for **Fee**. Select **Save transaction**.
4. Open **Price history**. Set **Date** to `02/11/2026`. Select `Demo World ETF`. Enter `110` for **Quote**. Select **Save price**.
5. Open **Cash snapshots**. Set **Date** to `01/11/2026`. Select `Demo broker`. Enter `230` for **Balance**. Select **Save cash snapshot**.

Vault In Time uses the purchase quote as the price for 1 November. The cash snapshot gives the broker's end-of-day cash balance after the purchase.

## Check the result

1. Open **Reports**.
2. Set **From date** to `01/11/2026`.
3. Set **To date** to `02/11/2026`.
4. Select **Update reports**.

Check **Ending value** at the top. In **Asset history**, open **View source data** to see the investment and cash amounts for `02/11/2026`.

| Report value | Expected amount |
| --- | ---: |
| Investment value | 550.00 EUR |
| Cash | 230.00 EUR |
| Total financial assets | **780.00 EUR** |

![Vault In Time Reports with the expected total and asset history](images/first-report.png)

Stop the server with Ctrl+C in the first terminal. The fictional records stay in `vault-in-time-demo/data/financial-life.sqlite`. Use a separate clone or a [different database path](run-locally.md#find-your-data) for personal records.

If a step is unclear or fails, open a [GitHub issue](https://github.com/SamSalvatico/vault-in-time/issues). Include the step, your operating system, and the result. Use fictional data in screenshots and examples.
