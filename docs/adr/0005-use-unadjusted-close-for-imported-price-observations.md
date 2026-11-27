# Use unadjusted close for imported price observations

Price observations represent an instrument's quoted market value on their actual observation date, alongside separately recorded investment transactions. EODHD imports use ordinary daily close rather than adjusted close, which incorporates split and dividend adjustments and can revise historical values. This preserves the existing valuation meaning without introducing a total-return series or corporate-action adjustments into the transaction model; handling corporate actions remains a separate design concern.
