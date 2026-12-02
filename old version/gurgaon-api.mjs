import { archiveRecords } from './gurgaon-archive.mjs';
import { fetchDataGov, fetchMandiBhav, fetchMandiBhavHistory, normalizeDataGov, normalizeMandiBhav } from './mandi-services.mjs';

// All markets in Gurgaon district, Haryana.
const location = { state: 'Haryana', district: 'Gurgaon', markets: [] };
const providers = [
  { name: 'data.gov.in', fetch: fetchDataGov, normalize: normalizeDataGov },
  { name: 'MandiBhavAajKa', fetch: fetchMandiBhav, normalize: normalizeMandiBhav },
];

function belongsToGurgaon(record) {
  return String(record.state).trim().toLowerCase() === 'haryana'
    && ['gurgaon', 'gurugram'].includes(String(record.district).trim().toLowerCase());
}

function send(res, status, body, cache = 'no-store') {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache });
  res.end(JSON.stringify(body));
}

export async function gurgaonApi(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'Use GET to load market prices.' });
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/gurgaon/history') {
    const commodity = url.searchParams.get('commodity')?.trim();
    const market = url.searchParams.get('market')?.trim();
    const end = url.searchParams.get('end') || '';
    const days = Number(url.searchParams.get('days'));
    const endDate = new Date(end + 'T00:00:00Z');
    if (!commodity || commodity.length > 150 || !market || market.length > 150 || ![7, 30, 90, 365].includes(days)
        || !/^\d{4}-\d{2}-\d{2}$/.test(end) || !Number.isFinite(endDate.getTime())
        || endDate.toISOString().slice(0, 10) !== end) {
      return send(res, 400, { error: 'Invalid commodity, market, market date or history range.' });
    }
    const startDate = new Date(endDate);
    startDate.setUTCDate(endDate.getUTCDate() - days + 1);
    try {
      const history = await fetchMandiBhavHistory({ ...location, markets: [market] }, commodity, startDate.toISOString().slice(0, 10), end, days);
      return send(res, 200, { records: history.filter(belongsToGurgaon) });
    } catch (error) {
      return send(res, 502, { error: safeMessage(error) });
    }
  }
  if (url.pathname !== '/api/gurgaon') return send(res, 404, { error: 'Unknown market route.' });

  const results = await Promise.allSettled(providers.map(provider => provider.fetch(location)));
  const retrievedAt = new Date().toISOString();
  const records = [];
  const errors = [];
  results.forEach((result, index) => {
    const provider = providers[index];
    if (result.status === 'rejected') {
      errors.push({ source: provider.name, message: safeMessage(result.reason) });
      return;
    }
    const normalized = result.value.records.map(row => provider.normalize(row, retrievedAt));
    records.push(...normalized.filter(belongsToGurgaon));
  });
  // Archived prices back the "Last Available" status when a mandi has no record for today.
  const archive = archiveRecords(retrievedAt);
  records.push(...archive.records.filter(belongsToGurgaon));
  const failed = errors.length === providers.length && !archive.records.length;
  // Cache only fully successful responses at the edge, so live prices appear as soon as they are published.
  const cache = errors.length || failed ? 'no-store' : 'public, s-maxage=300, stale-while-revalidate=600';
  send(res, failed ? 502 : 200, { records, errors, retrievedAt, archive: archive.meta }, cache);
}

function safeMessage(error) {
  let message = String(error?.message || 'Price service unavailable.');
  for (const key of [process.env.DATAGOV_API_KEY, process.env.MANDI_API_KEY]) {
    if (key) message = message.replaceAll(key, '[redacted]');
  }
  return message;
}
