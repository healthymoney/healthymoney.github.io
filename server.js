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
