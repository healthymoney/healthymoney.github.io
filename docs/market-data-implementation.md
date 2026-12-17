# HealthyMoney EOD market-data integration

## Current production state

**Public numeric quote publishing is deliberately OFF.** HealthyMoney has not selected a provider and does not hold written permission to redistribute prices to public website visitors. The Worker therefore returns an explicit `awaiting-public-display-licence` status and the scheduled refresh exits without making a network request. Existing manual price entry and external exchange/provider links remain the fallback.

Do not set `MARKET_DATA_LICENSE_CONFIRMED=true` until the signed agreement has been reviewed and explicitly permits all of the following for healthymoney.github.io:

- Public display of numeric NSE/BSE EOD prices to unauthenticated visitors.
- Redistribution and caching of those prices on a public website.
- The exact symbols/exchanges and data delay covered.
- The proposed refresh cadence, storage duration and website's commercial/monetisation model.

A personal broker login, a personal-use broker API subscription, a free quote page, or an API key alone is not a public redistribution licence. Do not use personal Zerodha/INDmoney credentials as a public quote feed.

## Architecture

- Cloudflare Worker serves `GET /api/market-prices` to the HealthyMoney static site.
- Cloudflare KV stores only the latest licensed EOD snapshot.
- Worker Cron runs at 16:00 IST Monday-Friday (10:30 UTC), after the Indian cash-market close.
- The quote provider API token is stored as a Cloudflare Worker secret, never in GitHub Pages, source control or browser JavaScript.
- Browser-facing response contains quote value, previous close, exchange date, fetch timestamp and EOD frequency.
- The Worker validates provider symbols, positive prices and ISO dates before storing data.
- The Worker has an explicit fail-closed licence gate. No provider request occurs while that gate is false.

## Provider contract

The initial adapter accepts a provider endpoint configured in `QUOTE_API_URL` and expects a GET request with:

- `symbols`: comma-separated, licensed exchange symbols.
- `frequency=EOD`.
- `Authorization: Bearer <token>`.

The provider must return JSON in this shape:

```json
{
  "asOf": "2026-12-17",
  "quotes": [
    {
      "symbol": "IOC",
      "price": 145.98,
      "previousClose": 144.50,
      "asOf": "2026-12-17"
    }
  ]
}
```

This is an adapter contract, not an assertion that any particular vendor currently offers this exact API. Once a vendor is selected, map its documented response to this contract and verify its licence before enabling publishing.

## Deployment after licence approval

1. Obtain written public-display/redistribution approval from NSE Data & Analytics, BSE, or an exchange-authorised vendor.
2. Create a Cloudflare KV namespace and deploy the Worker using `workers/wrangler.toml.example` as the starting configuration.
3. Set `QUOTE_API_URL` to the vendor's documented endpoint.
4. Add the API credential using `wrangler secret put QUOTE_API_TOKEN`.
5. Set `STOCK_SYMBOLS` to only the covered symbols.
6. Set `MARKET_DATA_LICENSE_CONFIRMED=true` only after legal/contract review.
7. Configure the Worker URL in the website's market-data client (the client must never contain the provider token).
8. Verify the first successful EOD snapshot, quote dates, licensed delay, all published symbols, stale-data handling and the provider's attribution requirements before announcing automatic updates.

## Local tests

Run:

```sh
node --test workers/market-data-worker.test.cjs
```

The tests verify the fail-closed gate, provider payload validation and public endpoint behaviour. They do not claim that live data is available before a licensed provider is configured.
