# Personal Financial Assets

The financial assets tracked by one person across banks and brokers, including their historical values and the profit or loss on investment holdings.

## Language

**Instrument**:
A particular investment, such as an ETF, bond, stock, certificate, or fund, whose identity is independent of the accounts holding it.
_Avoid_: Holding, asset name

**Market**:
An optional descriptive label for an instrument's market, independent of the listing used to obtain its prices.
_Avoid_: Exchange code

**Pricing listing**:
The listing, identified by its ticker and exchange, used to obtain an instrument's market prices.
_Avoid_: Market

**Asset type**:
An instrument's broad form: ETF, bond, stock, certificate or fund.
_Avoid_: Exposure, tax category

**Exposure**:
The economic focus of an instrument, such as equity, government bonds, corporate bonds or money market. Exposure is constrained by its asset type and does not specify its tax treatment.
_Avoid_: Asset type, tax category

**Account**:
A bank or broker account in which cash or investment holdings are tracked. Separate accounts at the same institution remain distinct.

**Nominal amount**:
The face amount of an investment used as its holding quantity when prices are quoted as a percentage of that amount.

**Tracked financial assets**:
The combined value of the investment holdings and cash balances included in this tracker. This scope excludes property, debts, pensions, and physical valuables.
_Avoid_: Net worth, heritage

**Holding**:
An amount of a particular investment owned in a particular broker account.

**Investment transaction**:
A dated purchase, sale, or redemption of an investment in a broker account. Historical holdings are reconstructed from these transactions.

**Transaction reference**:
An optional user-supplied identifier for one investment transaction within an account, such as a broker execution reference. Distinct transactions may have identical financial details.

**Unit purchase price**:
The purchase price for one unit of an investment, before the separately recorded transaction fee.

**Purchase cost**:
The total amount paid for an investment purchase, including its transaction fee. For a per-unit quote, this is quantity multiplied by unit purchase price, plus the fee.

**Actual settlement total**:
The total amount actually paid for a purchase or received for a disposal, including the effect of the separately recorded fee. This can differ from an amount calculated from the quote alone.

**Redemption**:
A disposal that closes all or part of a holding when an investment is repaid, for example at maturity.

**Weighted-average cost**:
The remaining purchase cost of a holding divided by its remaining quantity, calculated separately for each instrument in each broker account. A partial sale removes purchase cost at this average; a new purchase adds its quantity and total purchase cost.
_Avoid_: Unit purchase price

**Quotation convention**:
The way an investment price is expressed: money per unit or a percentage of its nominal amount.

**Price observation**:
A recorded market price for an investment on a particular date, separate from the price recorded in an investment transaction. The latest recorded price is not necessarily a current market price.

**Price-date spacing**:
The minimum calendar-day distance between a requested price date and an instrument's last successfully fetched price date. It is independent of the time elapsed since the fetch.
_Avoid_: Cooldown, request-rate limit

**Fetched quote**:
A market quote retrieved for an instrument and a particular price date, whether or not it has been saved as a price observation.

**Unrealized profit/loss**:
The difference between a remaining holding's value at its latest recorded price and its attributable purchase cost, before sale fees and taxes. Dividends and coupons are excluded from this measure.
_Avoid_: Net sale proceeds, total return

**Reporting currency**:
The currency in which combined asset values are expressed; EUR in this tracker.

**Cash balance snapshot**:
The recorded cash balance of a bank or broker account on a particular date.
Investment transactions do not change this recorded balance automatically.

**Wealth change**:
The change in the value of tracked financial assets between dates, which may include both new savings and investment gains or losses.
_Avoid_: Investment return

**Allocation**:
The distribution of tracked financial assets across instruments, accounts, asset types, or exposures at a particular date.

**Concentration**:
The extent to which tracked financial assets are held in a single instrument, account, asset type, or exposure.
