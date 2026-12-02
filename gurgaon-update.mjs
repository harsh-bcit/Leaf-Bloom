import { fetchDataGov } from './mandi-services.mjs';
import { normalizeCommodity, normalizeMarket } from './commodities.mjs';
import { backend, isPersistent, loadDistrict, saveDistrict, loadMarket, saveMarket, loadStatus, saveStatus } from './gurgaon-store.mjs';

export const LOCATION = { state: 'Haryana', district: 'Gurgaon', markets: [] };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function indiaToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// A usable price is a finite number above zero. Zero, null, '' and NaN never reach the store.
export function validPrice(value) {
  if (value == null || String(value).trim() === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export const fromDataGovDate = value => {
  const m = typeof value === 'string' && value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

export const isGurgaon = r => String(r.state).trim().toLowerCase() === 'haryana'
  && ['gurgaon', 'gurugram'].includes(String(r.district).trim().toLowerCase());

// Data.gov.in rows -> { [commodityKey]: { [market]: { [date]: modal Rs/Quintal } } }, valid rows only.
// Several varieties/grades at one mandi on one date are averaged into one mandi price for that day.
export function groupApiRows(rows, today) {
  const sums = {};
  for (const r of rows) {
    if (!isGurgaon(r)) continue;
    const date = fromDataGovDate(r.arrival_date);
    const price = validPrice(r.modal_price);
    const key = normalizeCommodity(r.commodity);
    const market = String(r.market || '').trim();
    if (!date || date > today || price === null || !key || !market) continue;
    const slot = ((sums[key] ??= {})[market] ??= {})[date] ??= { total: 0, n: 0 };
    slot.total += price; slot.n += 1;
  }
  const out = {};
  for (const [key, markets] of Object.entries(sums)) for (const [market, dates] of Object.entries(markets)) for (const [date, s] of Object.entries(dates)) {
    ((out[key] ??= {})[market] ??= {})[date] = s.total / s.n;
  }
  return out;
}

// District series: only vegetables already on the board; only dates strictly newer than the stored latest date.
// The new point is the simple mean of the modal prices of the Gurgaon mandis reporting that vegetable that day.
// Returns the list of points added. Existing records are never modified or removed.
export function applyDistrictUpdates(district, grouped) {
  const added = [];
  for (const [key, entry] of Object.entries(district.district)) {
    const markets = grouped[key];
    if (!markets) continue;
    const latest = entry.records.length ? entry.records[entry.records.length - 1][0] : '';
    const perDate = {};
    for (const [market, dates] of Object.entries(markets)) for (const [date, price] of Object.entries(dates)) {
      if (date > latest) (perDate[date] ??= []).push(price);
    }
    for (const date of Object.keys(perDate).sort()) {
      const prices = perDate[date];
      const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
      entry.records.push([date, mean, null, 'data.gov.in', prices.length]);
      added.push({ commodity: key, date, modalQuintal: mean, mandis: prices.length });
    }
  }
  return added;
}

// Individual mandi series, kept apart from the district average. Inserts dates not yet stored; never edits a stored date.
export function applyMarketUpdates(existing, market, grouped) {
  const doc = existing || { market, series: {} };
  let added = 0;
  for (const [key, markets] of Object.entries(grouped)) {
    const dates = markets[market];
    if (!dates) continue;
    const series = (doc.series[key] ??= []);
    const have = new Set(series.map(r => r[0]));
    for (const [date, price] of Object.entries(dates)) {
      if (!have.has(date)) { series.push([date, price]); added += 1; }
    }
    series.sort((a, b) => a[0].localeCompare(b[0]));
  }
  return { doc, added };
}

export async function refreshPrices({ force = false, minIntervalMs = 30 * 60 * 1000 } = {}) {
  const status = await loadStatus().catch(() => ({}));
  if (!isPersistent()) return { ran: false, reason: 'No persistent price store is configured (add Upstash Redis / KV to the Vercel project).' };
  if (!force && status.checkedAt && Date.now() - Date.parse(status.checkedAt) < minIntervalMs) return { ran: false, reason: 'Checked recently.' };
  if (!process.env.DATAGOV_API_KEY) return { ran: false, reason: 'DATAGOV_API_KEY is missing.' };

  const checkedAt = new Date().toISOString();
  try {
    const { records } = await fetchDataGov(LOCATION);
    const today = indiaToday();
    const grouped = groupApiRows(records, today);

    const district = await loadDistrict();
    const added = applyDistrictUpdates(district, grouped);
    if (added.length) await saveDistrict(district);

    // Mandi series only for vegetables already on the board.
    const known = new Set(Object.keys(district.district));
    const marketNames = new Map();
    for (const [key, markets] of Object.entries(grouped)) if (known.has(key)) for (const m of Object.keys(markets)) marketNames.set(normalizeMarket(m), m);
    let marketAdded = 0;
    for (const [mKey, name] of marketNames) {
      const subset = Object.fromEntries(Object.entries(grouped).filter(([k]) => known.has(k)));
      const { doc, added: n } = applyMarketUpdates(await loadMarket(mKey), name, subset);
      if (n) { await saveMarket(mKey, doc); marketAdded += n; }
    }

    await saveStatus({ checkedAt, updatedAt: added.length || marketAdded ? checkedAt : status.updatedAt || null, lastError: null,
      lastUpdate: added.length ? added : status.lastUpdate || [] });
    return { ran: true, districtPointsAdded: added.length, marketPointsAdded: marketAdded, added };
  } catch (error) {
    // A failed check changes no prices; the previous values stay on the board.
    await saveStatus({ ...status, checkedAt, lastError: String(error.message || error).replaceAll(process.env.DATAGOV_API_KEY || '\u0000', '[redacted]') }).catch(() => {});
    return { ran: false, error: String(error.message || error).replaceAll(process.env.DATAGOV_API_KEY || '\u0000', '[redacted]') };
  }
}

export { backend };
