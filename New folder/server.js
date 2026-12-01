import { gurgaonApi } from './gurgaon-api.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  fetchDataGov, fetchMandiBhav, normalizeDataGov, normalizeMandiBhav, compareRecords
} from './mandi-services.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.join(root, 'dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2'
};
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '0.0.0.0';
const resourceId = '9ef84268-d588-465a-a308-a864a43d0070';

async function loadEnv() {
  try {
    const env = await readFile(path.join(root, '.env'), 'utf8');
    for (const line of env.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  } catch {}
}

await loadEnv();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/gurgaon' || url.pathname.startsWith('/api/gurgaon/')) {
    return gurgaonApi(req, res);
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type'
    });
    res.end();
    return;
  }
  if (url.pathname === '/api/compare' && req.method === 'GET') {
    const filters = {
      state: url.searchParams.get('state') || 'Haryana',
      district: url.searchParams.get('district') || 'Gurgaon',
      markets: url.searchParams.getAll('market').filter(Boolean),
      commodities: url.searchParams.getAll('commodity').filter(Boolean)
    };
    const [dataGovResult, mandiBhavResult] = await Promise.allSettled([
      fetchDataGov(filters),
      fetchMandiBhav(filters)
    ]);
    const retrievedAt = new Date().toISOString();
    const dataGovOk = dataGovResult.status === 'fulfilled';
    const mandiBhavOk = mandiBhavResult.status === 'fulfilled';
    const dataGovRaw = dataGovOk ? dataGovResult.value : null;
    const mandiBhavRaw = mandiBhavOk ? mandiBhavResult.value : null;
    const dataGovRecords = dataGovRaw
      ? dataGovRaw.records.map(record => normalizeDataGov(record, retrievedAt))
      : [];
    const mandiBhavRecords = mandiBhavRaw
      ? mandiBhavRaw.records.map(record => normalizeMandiBhav(record, mandiBhavRaw.meta?.retrievedAt || retrievedAt))
      : [];
    const comparison = compareRecords(dataGovRecords, mandiBhavRecords, filters);
    const countStatuses = comparison.rows.reduce((counts, row) => {
      counts[row.status] = (counts[row.status] || 0) + 1;
      return counts;
    }, {});
    const redact = error => {
      let message = String(error?.message || 'Unexpected source error');
      for (const secret of [process.env.DATAGOV_API_KEY, process.env.MANDI_API_KEY].filter(Boolean)) {
        message = message.split(secret).join('[redacted]');
      }
      return message;
    };
    const sourceStatus = (ok, result, source) => ok ? {
      status: 'ok', httpStatus: result.httpStatus, responseTimeMs: result.responseTimeMs,
      recordsReceived: result.records.length, pages: result.pages.length,
      total: result.total, retrievedAt: source === 'MandiBhavAajKa' ? result.meta?.retrievedAt || null : retrievedAt,
      meta: source === 'MandiBhavAajKa' ? result.meta : undefined
    } : { status: 'error', httpStatus: null, recordsReceived: 0, pages: 0, error: redact(result.reason) };

    const body = {
      filters, retrievedAt,
      sources: {
        dataGov: sourceStatus(dataGovOk, dataGovOk ? dataGovRaw : dataGovResult, 'data.gov.in'),
        mandiBhav: sourceStatus(mandiBhavOk, mandiBhavOk ? mandiBhavRaw : mandiBhavResult, 'MandiBhavAajKa')
      },
      dataGovRecords,
      mandiBhavRecords,
      comparisonRows: comparison.rows,
      selectedCounts: comparison.selectedCounts,
      outsideSelection: comparison.recordsOutsideSelection,
      duplicates: comparison.duplicates,
      statusCounts: countStatuses,
      raw: {
        dataGov: dataGovRaw ? dataGovRaw.pages : null,
        mandiBhav: mandiBhavRaw ? mandiBhavRaw.pages : null
      }
    };
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
    return;
  }
  if (url.pathname === '/api/mandi' && req.method === 'GET') {
    const key = process.env.DATAGOV_API_KEY;
    if (!key) {
      res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'No API key found. Add DATAGOV_API_KEY=your_key to .env and restart the server.' }));
      return;
    }
    const apiUrl = new URL(`https://api.data.gov.in/resource/${resourceId}`);
    apiUrl.searchParams.set('api-key', key);
    apiUrl.searchParams.set('format', 'json');
    apiUrl.searchParams.set('limit', '10');
    for (const name of ['filters[commodity]', 'filters[state.keyword]', 'filters[state]', 'filters[district]', 'filters[market]', 'filters[variety]', 'filters[grade]', 'filters[arrival_date]', 'filters[arrival_date.keyword]', 'filters[arrival_date.from]', 'filters[arrival_date.to]', 'offset']) {
      const value = url.searchParams.get(name);
      if (value) apiUrl.searchParams.set(name, value);
    }
    const started = performance.now();
    try {
      const response = await fetch(apiUrl, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      const body = await response.text();
      res.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'access-control-allow-origin': '*'
      });
      res.end(JSON.stringify({ httpStatus: response.status, responseTimeMs: Math.round(performance.now() - started), body }));
    } catch (error) {
      res.writeHead(502, {
        'content-type': 'application/json; charset=utf-8',
        'access-control-allow-origin': '*'
      });
      res.end(JSON.stringify({ error: error.name === 'TimeoutError' ? 'The data.gov.in API request timed out.' : `Could not reach data.gov.in: ${error.message}`, responseTimeMs: Math.round(performance.now() - started) }));
    }
    return;
  }
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  let pathname;
  try { pathname = decodeURIComponent(requested); } catch { res.writeHead(400); res.end(); return; }
  const safePath = path.resolve(webRoot, `.${pathname}`);
  if (!safePath.startsWith(webRoot + path.sep)) {
    res.writeHead(404); res.end('Not found'); return;
  }
  try {
    const data = await readFile(safePath);
    const type = types[path.extname(safePath)] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Not found');
  }
});

server.listen(port, host, () => console.log(`Leaf & Bloom running on ${host}:${port}`));
