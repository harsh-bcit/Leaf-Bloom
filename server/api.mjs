import { loadDistrict, loadStatus, isPersistent, getDistrictSource } from './store.mjs';
import { refreshPrices, validPrice, fromDataGovDate, isGurgaon, indiaToday, LOCATION } from './updater.mjs';
import { fetchDataGov } from './mandi-client.mjs';
import { DISPLAY_NAMES } from './commodities.mjs';

function send(res, status, body, cache = 'no-store') {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache });
  res.end(JSON.stringify(body));
}

// Stored prices are Rs/Quintal exactly as published; the API converts to Rs/kg (divide by 100) for display.
function toResponse(doc, status) {
  const commodities = Object.entries(doc.district).map(([key, entry]) => ({
    key, commodity: DISPLAY_NAMES[key] || entry.commodity, group: entry.group || null,
    series: entry.records.map(([date, quintal, arrival, source, mandis]) => ({
      date, modal: quintal / 100, arrival: arrival ?? null, source: source || 'agmarknet-report', ...(mandis ? { mandis } : {}),
    })),
  })).filter(c => c.series.length);
  const hasDataGov = commodities.some(c => c.series.some(s => s.source === 'data.gov.in'));
  const storeSource = getDistrictSource();
  const dataSource = !commodities.length
    ? 'none'
    : hasDataGov
      ? 'api'
      : storeSource;

  return {
    state: 'Haryana', district: 'Gurgaon', basis: 'District average', unit: 'INR/KG',
    commodities, dataSource, checkedAt: status.checkedAt || null, updatedAt: status.updatedAt || null,
    persistent: isPersistent(), error: status.lastError || null,
  };
}

export async function gurgaonApi(req, res) {
  const url = new URL(req.url, 'http://localhost');

  // Called by the Vercel cron job (and by hand with the secret) to look for newer prices.
  if (url.pathname === '/api/gurgaon/refresh') {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) return send(res, 401, { error: 'Unauthorized.' });
    return send(res, 200, await refreshPrices({ force: true }));
  }
  // Mandi-wise rows straight from Data.gov.in. Nothing here is stored or mixed into the district series.
  if (url.pathname === '/api/gurgaon/live') {
    if (req.method !== 'GET') return send(res, 405, { error: 'Use GET to load market prices.' });
    try {
      const today = indiaToday();
      const perKg = v => { const n = validPrice(v); return n === null ? null : n / 100; };
      const { records } = await fetchDataGov(LOCATION);
      const rows = records.filter(isGurgaon).map(r => ({
        commodity: String(r.commodity || '').trim(), market: String(r.market || '').trim(),
        variety: r.variety || null, grade: r.grade || null, date: fromDataGovDate(r.arrival_date),
        min: perKg(r.min_price), modal: perKg(r.modal_price), max: perKg(r.max_price),
      })).filter(r => r.commodity && r.market && r.date && r.date <= today && r.modal !== null);
      return send(res, 200, { rows, fetchedAt: new Date().toISOString() }, 'public, s-maxage=300, stale-while-revalidate=600');
    } catch (error) {
      const missingKey = /DATAGOV_API_KEY/.test(String(error?.message));
      // The key is never included; `detail` says why the call failed (timeout, HTTP status, network code) for debugging.
      const detail = String(error?.message || 'unknown error').replaceAll(process.env.DATAGOV_API_KEY || '\u0000', '[redacted]').slice(0, 200);
      console.error('Live prices failed:', detail);
      return send(res, missingKey ? 503 : 502, { error: missingKey ? 'Data.gov.in key is not configured.' : 'Data.gov.in is not responding right now.', detail });
    }
  }
  if (req.method !== 'GET') return send(res, 405, { error: 'Use GET to load market prices.' });
  if (url.pathname !== '/api/gurgaon') return send(res, 404, { error: 'Unknown market route.' });

  try {
    // Look for newer prices at most every 30 minutes; the board never waits on, or breaks because of, this check.
    await refreshPrices().catch(() => {});
    const [doc, status] = await Promise.all([loadDistrict(), loadStatus().catch(() => ({}))]);
    send(res, 200, toResponse(doc, status), 'public, s-maxage=300, stale-while-revalidate=600');
  } catch (error) {
    console.error('District API failed:', error);
    send(res, 502, { error: 'Price data is unavailable right now.', detail: String(error?.message || error) });
  }
}
