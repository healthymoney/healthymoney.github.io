'use strict';

const express = require('express');
const fs = require('node:fs/promises');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const CHANGED_FILES = [
  'CHANGELOG.md',
  'app.js',
  'data/stock-performance.json',
  'docs/blog-publishing.md',
  'docs/update-stock-prices-workflow.yml',
  'scripts/test_update_stock_prices.py',
  'scripts/update_stock_prices.py',
  'server.js',
  'styles.css',
  'sync.html',
  'tests/baseline.test.cjs',
  'tests/browser.spec.mjs'
];

const SYNC_FILES = [
  'CHANGELOG.md',
  'README.md',
  'app.js',
  'index.html',
  'performance.css',
  'performance.html',
  'performance.js',
  'server.js',
  'styles.css',
  'sync.html',
  'data/content.json',
  'data/stock-performance.json',
  'docs/blog-publishing.md',
  'docs/daily-editorial-standard.md',
  'docs/news-editorial.md',
  'docs/update-stock-prices-workflow.yml',
  'scripts/collect_news.py',
  'scripts/test_collect_news.py',
  'scripts/update_stock_prices.py',
  'scripts/test_update_stock_prices.py',
  'tests/baseline.test.cjs',
  'tests/browser.spec.mjs'
];

const zlib = require('node:zlib');

function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xEDB88320 : 0);
  }
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZipBuffer(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const rawBuf = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
    const compBuf = zlib.deflateRawSync(rawBuf);
    const crc = crc32(rawBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034B50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compBuf.length, 18);
    local.writeUInt32LE(rawBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);
    localParts.push(local, compBuf);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014B50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compBuf.length, 20);
    central.writeUInt32LE(rawBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centralParts.push(central);

    offset += local.length + compBuf.length;
  }
  const centralSize = centralParts.reduce((s, b) => s + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054B50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, ...centralParts, end]);
}

const QUOTE_CACHE_TTL_MS = 3 * 60 * 1000;
const quoteCache = new Map();

function normalizeYahooSymbol(raw) {
  const clean = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9.-]/g, '').slice(0, 24);
  if (!clean) return '';
  if (clean.includes('.') || clean.startsWith('^')) return clean;
  return `${clean}.NS`;
}

function istDateFromEpoch(epochSeconds) {
  if (!Number.isFinite(epochSeconds)) return null;
  const istMs = epochSeconds * 1000 + 19800 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

async function fetchYahooChart(yahooSymbol) {
  const cached = quoteCache.get(yahooSymbol);
  if (cached && Date.now() - cached.ts < QUOTE_CACHE_TTL_MS) {
    return cached.data;
  }
  const hosts = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
  let lastErr = null;
  for (const host of hosts) {
    const url = `https://${host}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=1d&range=5d`;
    try {
      const resp = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
          'Accept': 'application/json'
        },
        signal: AbortSignal.timeout(6000)
      });
      if (!resp.ok) {
        lastErr = new Error(`HTTP ${resp.status}`);
        continue;
      }
      const payload = await resp.json();
      const meta = payload?.chart?.result?.[0]?.meta;
      const price = Number(meta?.regularMarketPrice);
      if (!meta || !Number.isFinite(price) || price <= 0) {
        lastErr = new Error('No market price');
        continue;
      }
      const prevCloseRaw = Number(meta.chartPreviousClose ?? meta.previousClose);
      const previousClose = Number.isFinite(prevCloseRaw) && prevCloseRaw > 0 ? Number(prevCloseRaw.toFixed(2)) : null;
      const roundedPrice = Number(price.toFixed(2));
      const change = previousClose !== null ? Number((roundedPrice - previousClose).toFixed(2)) : null;
      const changePct = previousClose !== null
        ? Number((((roundedPrice - previousClose) / previousClose) * 100).toFixed(2))
        : (Number.isFinite(Number(meta.regularMarketChangePercent)) ? Number(Number(meta.regularMarketChangePercent).toFixed(2)) : null);
      const result = {
        symbol: yahooSymbol,
        baseSymbol: yahooSymbol.replace(/\.(NS|BO)$/i, ''),
        price: roundedPrice,
        previousClose,
        change,
        changePct,
        currency: meta.currency || 'INR',
        exchange: meta.exchangeName || meta.fullExchangeName || 'NSE',
        marketTime: Number.isFinite(Number(meta.regularMarketTime)) ? Number(meta.regularMarketTime) : null,
        priceDate: istDateFromEpoch(Number(meta.regularMarketTime)) || istDateFromEpoch(Date.now() / 1000)
      };
      if (quoteCache.size >= 200) {
        const oldestKey = quoteCache.keys().next().value;
        quoteCache.delete(oldestKey);
      }
      quoteCache.set(yahooSymbol, { ts: Date.now(), data: result });
      return result;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Quote fetch failed');
}

app.get('/api/quotes', async (req, res) => {
  const rawList = String(req.query.symbols || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 25);

  if (!rawList.length) {
    return res.status(400).json({ ok: false, error: 'Missing symbols query parameter' });
  }

  const pairs = rawList
    .map((raw) => ({ raw: raw.toUpperCase(), yahoo: normalizeYahooSymbol(raw) }))
    .filter((p) => p.yahoo);

  const quotes = {};
  const errors = {};
  await Promise.all(
    pairs.map(async ({ raw, yahoo }) => {
      try {
        const quote = await fetchYahooChart(yahoo);
        quotes[raw] = quote;
        if (quote.baseSymbol && !quotes[quote.baseSymbol]) {
          quotes[quote.baseSymbol] = quote;
        }
      } catch (err) {
        errors[raw] = err.message || 'Unavailable';
      }
    })
  );

  res.setHeader('Cache-Control', 'public, max-age=120');
  res.json({
    ok: true,
    source: 'Yahoo Finance public market feed (free)',
    fetchedAt: new Date().toISOString(),
    quotes,
    errors
  });
});

app.get('/api/sync-bundle', async (req, res) => {
  const list = req.query.scope === 'changed' ? CHANGED_FILES : SYNC_FILES;
  const files = [];
  for (const rel of list) {
    try {
      const content = await fs.readFile(path.join(__dirname, rel), 'utf8');
      files.push({ path: rel, content });
    } catch {}
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, count: files.length, files });
});

app.get('/api/download-updates.zip', async (req, res) => {
  const list = req.query.scope === 'all' ? SYNC_FILES : CHANGED_FILES;
  const entries = [];
  for (const rel of list) {
    try {
      const data = await fs.readFile(path.join(__dirname, rel));
      entries.push({ name: rel, data });
    } catch {}
  }
  const zipBuf = buildZipBuffer(entries);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="healthymoney-updated-files.zip"');
  res.send(zipBuf);
});

app.get('/api/file', async (req, res) => {
  const rel = String(req.query.path || '');
  if (!SYNC_FILES.includes(rel)) {
    return res.status(404).send('Not found');
  }
  const abs = path.join(__dirname, rel);
  res.setHeader('Cache-Control', 'no-store');
  res.download(abs, path.basename(rel));
});

app.use(express.static(__dirname, {
  index: 'index.html',
  dotfiles: 'ignore'
}));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`HealthyMoney listening on http://${HOST}:${PORT}`);
});
