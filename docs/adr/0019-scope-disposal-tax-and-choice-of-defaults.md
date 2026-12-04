# Scope disposal tax and let users choose asset-type defaults

Use one declared tax residence per financial dataset. Start with estimates for sales and redemptions in ordinary taxable brokerage accounts for Italian tax residents. Record dividends and coupons as net receipts.

When users create instruments on desktop or Android, let them choose whether to use the shared default tax rules for the asset type or set tax manually. Instruments that use the defaults stay linked to those rules. A manual rate can be blank or range from 0% through 100%. Users can change their choice later and add exposure and tax details as needed.

Provide automatic estimates for ordinary shares, plain bonds with known tax eligibility, and eligible ETFs and funds. The first release handles certificates, ETCs, and ETNs through manual rates.

When a CSV import creates instruments, let the user choose default tax rules or manual tax with the rate left blank for the batch. Users can change the choice on an individual instrument later.

Offer ETF, Fund, Stock, Bond, Certificate, ETC, and ETN as asset types so exchange-traded products retain their market form. Offer exposures such as Government bonds, Corporate bonds, Diversified bonds, and Commodities. Use Mixed for exposures across asset classes.

Provide the [Instrument guide](../instrument-guide.md) in Settings and next to Asset type in the desktop and Android forms. Restore the unfinished instrument form when a user returns from the guide.
