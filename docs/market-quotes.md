# HealthyMoney market quotes

## Zero-cost interim display

The watchlist uses TradingView's official embeddable Mini Symbol Overview widget for NSE/BSE symbols. It is loaded directly in the visitor's browser, retains TradingView attribution, and is used only for human-readable display.

- The widget can show a current/latest quote and a compact chart when the instrument is supported.
- Quote availability, freshness and delay depend on the exchange and TradingView's data entitlements. Do not label it "live" or promise a fixed 15-minute delay.
- A TradingView paid website account does not make embedded widgets real-time; TradingView says real-time website data requires an exchange arrangement.
- HealthyMoney does not scrape, parse, export, cache or store widget prices. The widget price is not copied into `data/stock-performance.json` and is not used to calculate research performance.
- Keep the published research reference price and its date separate from the embedded market quote.

## Commercial-use and data-rights gate

TradingView's widget page describes free widgets for website embedding. Its Terms of Use also contain display-only, attribution and commercial-use restrictions. HealthyMoney has optional paid support/workshop offerings, so confirm in writing that this use is permitted for the current site and business model before relying on the widget in a monetised production service. Do not remove branding or use widget data as an API.

If permission is not available, remove the embedded widget and retain only links to the exchange or a user's broker quote page. Do not fall back to scraping exchange pages or republishing a personal-use broker API.

## Upgrade path

If HealthyMoney later needs a numeric latest-price field, automatic performance calculations or guaranteed 15-minute delay, obtain written public-display/redistribution rights from NSE/BSE or an authorised vendor. Then implement a server-side provider adapter and cache only within the licence terms.

## References

- [TradingView free widgets](https://in.tradingview.com/widget/)
- [TradingView Terms of Use](https://in.tradingview.com/policies/)
- [NSE Data Sharing & Usage Policy](https://www.nseindia.in/static/market-data/nse-data-policy)
- [Upstox API Usage Policy](https://upstox.com/developer/api-documentation/api-usage-policy/)
