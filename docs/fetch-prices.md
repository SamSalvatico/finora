# Fetch prices from EODHD

Vault In Time retrieves daily EUR closing prices for the listings you configure. Your EODHD subscription determines which listings and dates are available. See [Enter records](records.md#record-trades-prices-and-cash) to enter prices manually.

## Configure EODHD

1. Copy `apps/api/.env.sample` to `apps/api/.env`.
2. Set `EODHD_API_KEY` in `apps/api/.env`.
3. Restart the server.
4. Open **Instruments** under **Manage**, or select **Configure instruments** from **Automatic pricing**.
5. Edit the instrument and expand **EODHD provider**. Set the ticker and exchange.
6. Confirm that the instrument's quotation convention matches the listing.

**Market** is an optional description. The ticker and exchange identify the listing. Vault In Time checks the listing currency and uses the quote units from EODHD.

If `apps/api/.env` is absent, Vault In Time can use the legacy `server/.env` file. Values already set in the process environment take precedence.

## Review and save prices

1. Open **Automatic pricing**.
2. Select a date and the instruments to check.
3. Select **Fetch prices**.
4. Review the quotes and source dates.
5. Confirm any replacement of an existing price.
6. Select **Save selected prices**.

EODHD must have a closing price for the exact date. Weekends, holidays, and closes that EODHD has yet to publish can return no price. You can save successful rows when other rows fail.

Vault In Time can reuse a lookup for instruments that share a listing. An uncached lookup can use one listing request and one historical price request.

## Review cached prices

The `EODHD_MIN_PRICE_DATE_GAP_DAYS` setting gives the minimum gap between the last successful fetch date and another requested date. The default is seven days. After a successful 20 November fetch, the gap blocks dates from 14 to 26 November.

Select **Review cached quotes** to inspect saved fetch results. You can retry failed requests. Changing the listing or quotation convention clears its confirmation and retained result.
