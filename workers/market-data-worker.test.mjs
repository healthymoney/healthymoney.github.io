'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseProviderPayload, fetchLicensedQuotes, handleRequest } = await import('./market-data-worker.mjs');

test('provider payload keeps only requested symbols with valid positive prices and dates', () => {
  const result = parseProviderPayload({ asOf: '2026-12-17', quotes: [
    { symbol: 'IOC', price: 145.98, previousClose: 144.5 },
    { symbol: 'UNKNOWN', price: 12, asOf: '2026-12-17' },
    { symbol: 'HFCL', price: -1, asOf: '2026-12-17' },
    { symbol: 'LOTUSEYE', price: 120, asOf: 'bad-date' }
  ] }, ['IOC', 'HFCL', 'LOTUSEYE']);
  assert.equal(result.quotes.length, 1);
  assert.equal(result.quotes[0].symbol, 'IOC');
  assert.equal(result.quotes[0].asOf, '2026-12-17');
  assert.equal(result.frequency, 'EOD');
});

test('scheduled refresh refuses to call a provider without written licence flag', async () => {
  let called = false;
  const originalFetch = global.fetch;
  global.fetch = async () => { called = true; throw new Error('must not call'); };
  try {
    await assert.rejects(fetchLicensedQuotes({
      MARKET_DATA_LICENSE_CONFIRMED: 'false',
      QUOTE_API_URL: 'https://provider.example/quotes',
      QUOTE_API_TOKEN: 'secret',
      STOCK_SYMBOLS: 'IOC',
      MARKET_QUOTES: { put: async () => {} }
    }), /disabled until written redistribution permission/);
    assert.equal(called, false);
  } finally { global.fetch = originalFetch; }
});

test('public endpoint clearly reports disabled state before licence approval', async () => {
  const response = await handleRequest(new Request('https://worker.example/api/market-prices'), {
    MARKET_DATA_LICENSE_CONFIRMED: 'false'
  });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.enabled, false);
  assert.equal(body.status, 'awaiting-public-display-licence');
  assert.deepEqual(body.quotes, []);
});

test('public endpoint serves the stored snapshot after licence approval', async () => {
  const snapshot = { asOf: '2026-12-17', frequency: 'EOD', quotes: [{ symbol: 'IOC', price: 145.98 }] };
  const response = await handleRequest(new Request('https://worker.example/api/market-prices'), {
    MARKET_DATA_LICENSE_CONFIRMED: 'true',
    MARKET_QUOTES: { get: async key => key === 'latest-eod-quotes' ? JSON.stringify(snapshot) : null }
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).quotes[0].price, 145.98);
});
