# HealthyMoney market-price display policy

## Current implementation

HealthyMoney does not currently publish third-party numeric prices. The public stock register retains publisher-supplied research reference values only where appropriate, plus stock identifiers, research dates and outbound exchange/provider quote links. Reader-entered current prices remain local to the reader's browser.

An EOD market-data integration scaffold exists under `workers/`. It uses a server-side Cloudflare Worker and KV, with a weekday refresh schedule. It is fail-closed: until `MARKET_DATA_LICENSE_CONFIRMED` is explicitly set to `true`, the endpoint reports that public display is disabled and the scheduled job makes no provider request. See [market-data implementation](market-data-implementation.md).

## Why there is no free public quote feed

- Free public access to a quote does not grant redistribution rights.
- Exchange and vendor agreements can distinguish personal use, internal use, website display and redistribution.
- A personal broker account/API key is not a workaround for public redistribution rights.
- The SEBI educational-price-data lag does not, by itself, grant a blanket licence for any public website or commercial use.

## Paid/authorised upgrade path

Before enabling numeric public prices, obtain written confirmation from NSE Data & Analytics, BSE or an exchange-authorised vendor that the agreement covers public website display, redistribution, the symbols/exchanges, EOD delay, caching and monetisation model. Then configure the Worker using the documented deployment steps. Do not scrape exchange pages, reverse-engineer endpoints, or relay a personal-use broker API.

## References

- [NSE Data Sharing & Usage Policy](https://www.nseindia.com/static/market-data/nse-data-policy)
- [NSE real-time and delayed data products](https://www.nse.in/static/market-data/real-time-data-subscription)
- [NSE product tariffs](https://www.nseindia.in/static/market-data/products-tariff)
- [BSE Self Data Feed](https://marketdata.bseindia.com/)
- [SEBI: Norms for sharing and usage of price data for educational purposes (8 May 2026)](https://www.sebi.gov.in/sebi_data/attachdocs/may-2026/1778242522289.pdf)
- [Upstox API Usage Policy](https://upstox.com/developer/api-documentation/api-usage-policy/)
