import {
  loadDistrict,
  loadPricingSettings,
  loadLiveRecords,
  loadLatestSync,
} from './store.mjs';

import { getRequestIdentity } from './auth.mjs';
import { placeRetailOrder } from './orders.mjs';
import { indiaToday, validPrice } from './utils.mjs';

import { DISPLAY_NAMES } from './commodities.mjs';

import {
  calculatePrice,
  pricedRecord,
  marketIdentity,
  selectMarketSeries,
  groupMarketSeries,
} from './pricing.mjs';

async function fetchTodayGurgaon() {
  const key = process.env.DATAGOV_API_KEY;
  if (!key) throw new Error('Missing government API key');
  const today = indiaToday();
  const url = new URL('https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070');
  url.search = new URLSearchParams({
    'api-key': key, format: 'json', limit: '100',
    'filters[state.keyword]': 'Haryana', 'filters[district]': 'Gurgaon',
  });
  const rows = [];
  const signal = AbortSignal.timeout(25000);
  for (let offset = 0; ; ) {
    url.searchParams.set('offset', String(offset));
    const response = await fetch(url, { signal, cache: 'no-store' });
    if (!response.ok) throw new Error('Government API unavailable');
    const body = await response.json();
    if ((body.status && body.status !== 'ok') || !Array.isArray(body.records)) {
      throw new Error('Invalid government API response');
    }
    for (const r of body.records) {
      const date = String(r.arrival_date).split('/').reverse().join('-');
      if (date === today && /^haryana$/i.test(r.state) && /^(gurgaon|gurugram)$/i.test(r.district)
          && r.market && r.commodity && validPrice(r.modal_price) !== null) {
        rows.push({ ...r, date });
      }
    }
    offset += body.records.length;
    if (!body.records.length || offset >= Number(body.total)) break;
  }
  return rows;
}

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'private, no-store',
    Vary: 'Authorization',
  });

  res.end(JSON.stringify(body));
}

function toResponse(doc, liveRows, role, settings, sync) {
  const liveByCommodity = new Map();

  for (const row of liveRows) {
    const list = liveByCommodity.get(row.commodity_key) || [];

    list.push(row);
    liveByCommodity.set(row.commodity_key, list);
  }

  const entries = new Map(Object.entries(doc.district));
  for (const [key, [row]] of liveByCommodity) {
    if (!entries.has(key)) entries.set(key, { commodity: row.commodity_name, group: row.commodity_group, records: [] });
  }
  const commodities = [...entries]
    .map(([key, entry]) => {
      const series = entry.records.map(
        ([date, quintal, , source]) => ({
          date,
          source: source || 'agmarknet-csv',
          market: 'Gurgaon District',
          ...pricedRecord(
            Number(quintal) / 100,
            role,
            settings
          ),
        })
      );

      const commodityRows = liveByCommodity.get(key) || [];
      const formatLiveRecord = row => ({
        date: row.price_date,
        market: row.market_name,
        variety: row.variety,
        grade: row.grade,
        source: 'data.gov.in',
        ...(role === 'owner' ? { fetchedAt: row.last_fetched_at } : {}),

        ...pricedRecord(
          Number(row.modal_quintal) / 100,
          role,
          settings
        ),
      });
      const liveSeries = selectMarketSeries(commodityRows).map(formatLiveRecord);
      const marketSeries = groupMarketSeries(commodityRows).map(({ id, records }) => ({
        id, series: records.map(formatLiveRecord),
      }));

      return {
        key,
        commodity: DISPLAY_NAMES[key] || entry.commodity,
        group: entry.group || null,
        series,
        liveSeries,
        marketSeries,
      };
    })
    .filter(c => c.series.length || c.liveSeries.length);

  return {
    state: 'Haryana',
    district: 'Gurgaon',
    basis: 'Reported modal prices',
    unit: 'INR/KG',
    role,
    commodities,

    ...(role === 'owner'
      ? { pricingSettings: settings }
      : {}),

    dataSource: 'supabase',
    checkedAt: sync?.completed_at || null,
    updatedAt: sync?.completed_at || null,
    persistent: true,
    error: null,
  };
}

async function manualSync(req, res, role) {
  if (role !== 'owner') {
    return send(res, 403, {
      error: 'Only the owner can refresh prices.',
    });
  }

  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Edge Function configuration missing');
  }

  const response = await fetch(
    `${url}/functions/v1/sync-mandi-prices`,
    {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: req.headers.authorization,
        'Content-Type': 'application/json',
        'x-region': 'ap-south-1',
      },
      body: '{}',
      signal: AbortSignal.timeout(120000),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    return send(res, response.status, {
      error: response.status === 409
        ? 'Another synchronization is already running.'
        : 'Synchronization failed. Check sync logs.',
    });
  }

  return send(res, 200, result);
}

export async function gurgaonApi(req, res) {
  const url = new URL(req.url, 'http://localhost');

  let identity;
  let role;

  try {
    identity = await getRequestIdentity(req);
    role = identity.role;
  } catch {
    return send(res, 401, {
      error: 'Unable to verify user session.',
    });
  }

  try {
    if (url.pathname === '/api/gurgaon/orders') {

      if (req.method !== 'POST') {
        return send(res, 405, {
          error: 'Use POST.',
        });
      }

      try {
        const result = await placeRetailOrder(
          req,
          identity,
          async () => {
            const [doc, liveRows, settings] =
              await Promise.all([
                loadDistrict(),
                loadLiveRecords(),
                loadPricingSettings(),
              ]);

            return toResponse(
              doc,
              liveRows,
              'consumer',
              settings,
              null
            ).commodities;
          }
        );

        return send(res, 200, result);

      } catch (error) {
        if (!error.status) {
          console.error('Retail order request failed.');
        }

        return send(res, error.status || 502, {
          error: error.status
            ? error.message
            : 'Unable to submit order. Please retry.',
          code: error.code || 'ORDER_UNAVAILABLE',
        });
      }
    }

    if (url.pathname === '/api/gurgaon/refresh') {
      if (req.method !== 'POST') {
        return send(res, 405, { error: 'Use POST.' });
      }

      return await manualSync(req, res, role);
    }

    if (req.method !== 'GET') {
      return send(res, 405, { error: 'Use GET.' });
    }

    if (url.pathname === '/api/gurgaon/live') {
      let records;
      try {
        records = await fetchTodayGurgaon();
      } catch {
        return send(res, 502, { error: 'Unable to fetch live prices from Data.gov.in.' });
      }
      const settings = records.length && role !== 'owner' && role !== 'guest'
        ? await loadPricingSettings() : null;

      const markup = !settings
        ? 0
        : role === 'merchant'
          ? settings.merchantMarkup
          : settings.consumerMarkup;

      const convert = value => {
        const price = validPrice(value);
        if (price === null) return null;

        return calculatePrice(
          price / 100,
          markup
        );
      };

      const rows = records.map(r => ({
        commodity: r.commodity, market: r.market, variety: r.variety, grade: r.grade,
        date: r.date, min: convert(r.min_price), modal: convert(r.modal_price), max: convert(r.max_price),
      }));
      return send(res, 200, { rows, role, fetchedAt: new Date().toISOString() });
    }

    if (url.pathname !== '/api/gurgaon') {
      return send(res, 404, {
        error: 'Unknown market route.',
      });
    }

    const [doc, liveRows, settings, sync] =
      await Promise.all([
        loadDistrict(),
        loadLiveRecords(),
        loadPricingSettings(),
        loadLatestSync(),
      ]);

    return send(
      res,
      200,
      toResponse(doc, liveRows, role, settings, sync)
    );

  } catch (error) {
    console.error('Mandi API failed:', error?.message);

    return send(res, 502, {
      error: 'Price service temporarily unavailable.',
    });
  }
}
