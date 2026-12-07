import { indiaToday } from './utils.mjs';
import { pricedRecord } from './pricing.mjs';

const fields = 'price_date,commodity_key,commodity_name,commodity_group,market_name,variety,grade,modal_quintal,source,last_fetched_at';
const order = 'commodity_key.asc,market_name.asc,variety.asc,grade.asc,price_date.asc';
const cache = new Map();
export function clearHistoryCache() { cache.clear() }
export function cached(key, read, ttl = 60000) {
  const hit = cache.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const entry = { until: Date.now() + ttl, value: Promise.resolve().then(read) };
  cache.set(key, entry);
  entry.value.catch(() => { if (cache.get(key) === entry) cache.delete(key) });
  return entry.value;
}
function eq(value) { return 'eq.' + value }
async function page(table, params, count = false) {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw Error('Supabase configuration missing');
  const res = await fetch(url + '/rest/v1/' + table + '?' + new URLSearchParams(params), {
    headers: { apikey: key, Accept: 'application/json', ...(count ? { Prefer: 'count=exact' } : {}) }, signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) throw Error('Market history query failed (' + res.status + ')');
  return { rows: await res.json(), total: Number(res.headers.get('content-range')?.split('/')[1] || 0) };
}
async function pages(table, params, max = Infinity) {
  const rows = [];
  for (; ;) {
    const { rows: part } = await page(table, { ...params, limit: String(Math.min(500, max - rows.length)), offset: String(rows.length) });
    if (!part.length) return rows;
    rows.push(...part);
    if (rows.length >= max) return rows;
  }
}
export function preview(fresh = false) {
  const read = () => pages('lb_market_preview_v1', { select: fields, order });
  return fresh ? read() : cached('preview', read);
}
export async function marketDays(
  key,
  market,
  variety,
  grade,
  days,
  role
) {
  const params = {
    select: fields + ',min_quintal,max_quintal',
    commodity_key: eq(key),
    market_name: eq(market),
    variety: eq(variety),
    grade: eq(grade),
    order: 'price_date.desc',
    and: '(price_date.lte.' + indiaToday() + ')',
  };

  const rows = await pages(
    'lb_market_history_v1',
    params,
    days + 1
  );

  return rows.reverse();
}
export function formatMarket(row, role, settings) {
  const privileged = ['owner', 'admin'].includes(role);

  const reportedDate =
    row.reported_date || row.price_date;

  return {
    date: row.price_date,
    market: row.market_name,
    variety: row.variety || '',
    grade: row.grade || '',
    source: row.source,

    ...(privileged ? {
      reportedDate,
      isCarriedForward:
        row.price_date !== reportedDate,
      fetchedAt: row.last_fetched_at || null
    } : {}),

    ...(row.min_quintal != null ? {
      min: pricedRecord(
        Number(row.min_quintal) / 100,
        role,
        settings
      ).modal
    } : {}),

    ...(row.max_quintal != null ? {
      max: pricedRecord(
        Number(row.max_quintal) / 100,
        role,
        settings
      ).modal
    } : {}),

    ...pricedRecord(
      Number(row.modal_quintal) / 100,
      role,
      settings
    )
  };
}
export function chart(rows, days, role, settings) {
  const today = indiaToday();

  const dailyRows = fillDays(rows, days, today);

  if (!dailyRows.length) {
    return {
      series: [],
      months: []
    };
  }

  const sums = new Map();

  for (const row of dailyRows) {
    const month = row.price_date.slice(0, 7);

    const group = sums.get(month) || {
      sum: 0,
      count: 0
    };

    group.sum += Number(row.modal_quintal);
    group.count++;

    sums.set(month, group);
  }

  return {
    series: dailyRows.map(row =>
      formatMarket(row, role, settings)
    ),

    months: [...sums].map(([month, group]) => ({
      month,

      avg: pricedRecord(
        group.sum / group.count / 100,
        role,
        settings
      ).modal
    }))
  };
}
export function inspectHistory(mode, offset, term, role) {
  const conflicts = mode === 'conflicts';
  const params = { select: conflicts ? 'price_date,commodity_name,market_name,variety,grade,min_quintal,max_quintal,modal_quintal,historical_min,historical_max,historical_modal' : 'price_date,commodity_name,market_name,variety,grade,min_quintal,max_quintal,modal_quintal,arrival_mt', order: 'price_date.desc,commodity_key.asc,market_name.asc,variety.asc,grade.asc', limit: '25', offset: String(offset) };
  if (role !== 'owner') {
    params.price_date = 'neq.2026-11-25';
  }
  if (conflicts) params.conflict = 'eq.true';
  if (term) { const pattern = '"*' + term.replace(/["\\]/g, '\\$&') + '*"'; params.or = '(' + ['commodity_name', 'market_name', 'variety', 'grade'].map(k => k + '.ilike.' + pattern).join(',') + ')'; }
  return page(conflicts ? 'lb_market_history_v1' : 'agmarknet_market_history', params, true);
}

export function fillDays(rows, days, today = indiaToday()) {
  const actual = rows
    .filter(r => r.price_date <= today)
    .sort((a, b) =>
      a.price_date.localeCompare(b.price_date)
    );

  if (!actual.length) return [];

  const DAY = 86400000;

  const end = Date.parse(today + 'T00:00:00Z');

  const start = Math.max(
    Date.parse(actual[0].price_date + 'T00:00:00Z'),
    end - (days - 1) * DAY
  );

  const result = [];

  let index = 0;
  let lastReport = null;

  for (let time = start; time <= end; time += DAY) {

    const date = new Date(time)
      .toISOString()
      .slice(0, 10);

    while (
      index < actual.length &&
      actual[index].price_date <= date
    ) {
      lastReport = actual[index++];
    }

    if (!lastReport) continue;

    result.push({
      ...lastReport,
      price_date: date,
      reported_date: lastReport.price_date
    });
  }

  return result;
}