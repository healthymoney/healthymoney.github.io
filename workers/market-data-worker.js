'use strict';

const STORE_KEY = 'latest-eod-quotes';
const ALLOWED_ORIGIN = 'https://healthymoney.github.io';

function json(body, status = 200, origin = ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=300, stale-while-revalidate=3600',
      'access-control-allow-origin': origin,
      'vary': 'Origin'
    }
  });
}

function parseProviderPayload(payload, requestedSymbols) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.quotes)) {
    throw new Error('Provider response must contain a quotes array.');
  }
  const allowed = new Set(requestedSymbols);
  const quotes = [];
  for (const item of payload.quotes) {
    const symbol = String(item?.symbol || '').trim().toUpperCase();
    const price = Number(item?.price);
    const previousClose = item?.previousClose == null ? null : Number(item.previousClose);
    const asOf = String(item?.asOf || payload.asOf || '');
    if (!allowed.has(symbol) || !Number.isFinite(price) || price <= 0 ||
        (previousClose !== null && (!Number.isFinite(previousClose) || previousClose <= 0)) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(asOf)) continue;
    quotes.push({ symbol, price, previousClose, asOf, currency: 'INR' });
  }
  if (!quotes.length) throw new Error('Provider returned no valid quotes for requested symbols.');
  return { asOf: String(payload.asOf || quotes[0].asOf), fetchedAt: new Date().toISOString(), frequency: 'EOD', quotes };
}

async function fetchLicensedQuotes(env) {
  if (env.MARKET_DATA_LICENSE_CONFIRMED !== 'true') {
    throw new Error('Public market-data display is disabled until written redistribution permission is confirmed.');
  }
  if (!env.QUOTE_API_URL || !env.QUOTE_API_TOKEN || !env.STOCK_SYMBOLS || !env.MARKET_QUOTES) {
    throw new Error('Configure QUOTE_API_URL, QUOTE_API_TOKEN, STOCK_SYMBOLS and the MARKET_QUOTES KV binding.');
  }
  const symbols = [...new Set(env.STOCK_SYMBOLS.split(',').map(x => x.trim().toUpperCase()).filter(x => /^[A-Z0-9&.-]{1,20}$/.test(x)))];
  if (!symbols.length) throw new Error('No valid stock symbols are configured.');
  const url = new URL(env.QUOTE_API_URL);
  url.searchParams.set('symbols', symbols.join(','));
  url.searchParams.set('frequency', 'EOD');
  const response = await fetch(url, {
    headers: { authorization: 'Bearer ' + env.QUOTE_API_TOKEN, accept: 'application/json' }
  });
  if (!response.ok) throw new Error('Licensed quote provider returned HTTP ' + response.status + '.');
  const payload = await response.json();
  const result = parseProviderPayload(payload, symbols);
  await env.MARKET_QUOTES.put(STORE_KEY, JSON.stringify(result));
  return result;
}

async function handleRequest(request, env) {
  const origin = request.headers.get('Origin') || '';
  if (origin && origin !== ALLOWED_ORIGIN) return json({ error: 'Origin not allowed.' }, 403, ALLOWED_ORIGIN);
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: {
      'access-control-allow-origin': ALLOWED_ORIGIN,
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-max-age': '86400',
      vary: 'Origin'
    }});
  }
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
  if (new URL(request.url).pathname !== '/api/market-prices') return json({ error: 'Not found.' }, 404);
  if (env.MARKET_DATA_LICENSE_CONFIRMED !== 'true') {
    return json({ enabled: false, frequency: 'EOD', status: 'awaiting-public-display-licence', quotes: [] });
  }
  if (!env.MARKET_QUOTES) return json({ error: 'Market quote storage is not configured.' }, 503);
  const stored = await env.MARKET_QUOTES.get(STORE_KEY);
  if (!stored) return json({ enabled: true, frequency: 'EOD', status: 'awaiting-first-refresh', quotes: [] });
  return json({ enabled: true, ...JSON.parse(stored) });
}

async function scheduled(controller, env, ctx) {
  if (env.MARKET_DATA_LICENSE_CONFIRMED !== 'true') return;
  ctx.waitUntil(fetchLicensedQuotes(env));
}

export { parseProviderPayload, fetchLicensedQuotes, handleRequest, scheduled };
export default { fetch: handleRequest, scheduled };
