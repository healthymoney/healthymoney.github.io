# HealthyMoney market-price display policy

## Zero-cost implementation

HealthyMoney does not embed, scrape, proxy, cache, or republish third-party stock prices. The public stock register withholds numeric reference, latest, previous-close and daily-change values until HealthyMoney has confirmed public-display rights. It retains the company/ticker, research date and article link, and provides outbound links to the official exchange and an external quote page. Visitors open the provider's own website to see its quote and timestamp.

This is the safest zero-cost implementation. A link to a provider's page is not the same as copying the provider's price into HealthyMoney.

## Why there is no free public quote feed

- NSE's data-sharing policy treats prices, delayed data and end-of-day data as market data and requires a relevant agreement for the permitted use; redistribution is restricted unless agreed.
- NSE offers delayed snapshot and end-of-day products, but website/app display is a separately priced use. Ask NSE Data & Analytics for the current tariff and a written public-display licence.
- BSE offers delayed data products through its data portal with plans, agreements and pricing.
- Broker APIs such as Upstox are not a workaround: Upstox explicitly prohibits showing its API market data to other users of a website/app, whether free or paid.
- SEBI's 8 May 2026 circular amended the educational-price-data lag to 30 days. This is not a blanket free public-data licence. Eligibility, purpose, the data-sharing entity and applicable agreements must be checked before publishing price data for educational purposes.

## Paid upgrade path

If HealthyMoney later needs numeric latest prices, dated reference prices, automatic performance calculations or a defined delay:

1. Ask NSE Data & Analytics and BSE for written quotations for public website display of delayed/EOD data, including the exact delay, symbols, monthly visitors, caching and whether the site has optional paid features.
2. Alternatively, approach an exchange-authorised data vendor and obtain written confirmation that its contract permits public redistribution on HealthyMoney.
3. Only after approval, add a server-side provider adapter, cache within the agreement's limits, retain source and timestamp metadata, and display the licensed delay clearly.
4. Keep public numeric price fields disabled until the contract and exchange permissions are confirmed.

Do not scrape NSE/BSE pages, reverse-engineer browser endpoints, use personal broker credentials, or relay a personal-use API to public visitors.

## References

- [NSE Data Sharing & Usage Policy](https://www.nseindia.com/static/market-data/nse-data-policy)
- [NSE real-time and delayed data products](https://www.nse.in/static/market-data/real-time-data-subscription)
- [NSE product tariffs](https://www.nseindia.in/static/market-data/products-tariff)
- [BSE Self Data Feed](https://marketdata.bseindia.com/)
- [SEBI: Norms for sharing and usage of price data for educational purposes (8 May 2026)](https://www.sebi.gov.in/sebi_data/attachdocs/may-2026/1778242522289.pdf)
- [Upstox API Usage Policy](https://upstox.com/developer/api-documentation/api-usage-policy/)
