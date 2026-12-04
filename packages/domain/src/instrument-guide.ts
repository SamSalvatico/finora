// App content from docs/instrument-guide.md.
export const instrumentGuide = {
  introduction: "Use Asset type to describe the product you hold. Use Exposure to describe what drives its value. A bond ETF has asset type ETF and can have exposure Government bonds, Corporate bonds, or Diversified bonds.",
  sections: [
    {
      title: "ETF",
      description: "An exchange-traded fund pools money in a portfolio and trades on an exchange. An ETF can track an index or follow an investment strategy chosen by a manager.",
      example: {
        text: "Vanguard FTSE All-World UCITS ETF (USD) Accumulating (IE00BK5BQT80) holds shares in companies across developed and emerging markets. Its exposure is Equity.",
        label: "Vanguard product page",
        url: "https://www.vanguard.co.uk/professional/product/etf/equity/9679/IE00BK5BQT80",
      },
    },
    {
      title: "Fund",
      description: "A fund pools money from investors. When you buy or redeem through a provider, your order typically uses the fund’s calculated price for a dealing day.",
      example: {
        text: "Fidelity Funds Euro Bond Fund A-ACC-EUR (LU0251130638) invests mainly in euro-denominated bonds. Its exposure is Diversified bonds.",
        label: "Fidelity factsheet",
        url: "https://www.fidelityinternational.com/legal/documents/SG-en/hffs.SG-en.SG.G-EEBE.pdf",
      },
    },
    {
      title: "Stock",
      description: "A stock gives you an ownership share in one company. Its value changes with the share price, and the company may pay dividends.",
      example: {
        text: "ASML ordinary shares (NL0010273215) give shareholders an ownership stake in ASML. Their exposure is Equity.",
        label: "ASML share information",
        url: "https://www.asml.com/en/investors/shares",
      },
    },
    {
      title: "Bond",
      description: "A bond is a loan to a government, company, or other issuer. The bond terms specify how the issuer repays the loan and whether it pays interest along the way.",
      example: {
        text: "BTP Valore October 2028 (IT0005565400) is a loan to the Italian government with scheduled interest payments. Its exposure is Government bonds.",
        label: "Euronext bond page",
        url: "https://live.euronext.com/en/product/bonds/IT0005565400-MOTX",
      },
    },
    {
      title: "Certificate",
      description: "An investment certificate has a payout set by the issuer’s terms. The payout can depend on the price of an asset or basket, and on whether those prices cross levels set in the terms.",
      example: {
        text: "BNP Paribas Airbag Cash Collect (NLBNPIT23544) linked potential payments to a basket of Italian bank shares. Its exposure was Equity. The issuer redeemed this example early in December 2024.",
        label: "BNP Paribas product page",
        url: "https://investimenti.bnpparibas.it/product-details/NLBNPIT23544/",
      },
    },
    {
      title: "ETC",
      description: "An exchange-traded commodity gives exposure to a commodity or a commodity index. It can hold the commodity as backing or use contracts tied to commodity prices.",
      example: {
        text: "iShares Physical Gold ETC (IE00B4ND3602) is backed by physical gold. Its exposure is Commodities.",
        label: "iShares key information document",
        url: "https://www.ishares.com/gls-download/literature/kiid/uk_priips-ishares-physical-gold-etc-gb-ie00b4nd3602-en.pdf#page=1",
      },
    },
    {
      title: "ETN",
      description: "An exchange-traded note is a debt security with a value linked to an asset or index. You trade the note through an exchange. Its terms describe the issuer’s obligations and any backing it holds.",
      example: {
        text: "VanEck Bitcoin ETN (DE000A28M8D0) tracks the price of Bitcoin through a note backed by Bitcoin. Choose Other for this exposure.",
        label: "VanEck product page",
        url: "https://www.vaneck.com/it/en/investments/bitcoin-etp/",
      },
    },
  ],
  exposures: [
    {
      text: "Corporate bonds covers company debt. The iShares Core € Corp Bond UCITS ETF (IE00B3F81R35) tracks euro-denominated corporate bonds.",
      source: { label: "iShares factsheet", url: "https://www.ishares.com/gls-download/literature/fact-sheet/ieac-ishares-core-corp-bond-ucits-etf-fund-fact-sheet-en-de.pdf" },
    },
    { text: "Diversified bonds covers several bond segments, such as government and corporate debt in one portfolio." },
    {
      text: "Mixed covers more than one asset class. Vanguard LifeStrategy 60% Equity UCITS ETF (IE00BMVB5P51) combines shares and bonds.",
      source: { label: "Vanguard product page", url: "https://www.vanguard.co.uk/uk-fund-directory/product/etf/lifestrategy/9494/lifestrategy-60-equity-ucits-etf" },
    },
  ],
};
