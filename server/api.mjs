import {
  loadDistrict,
  loadPricingSettings,
  loadLiveRecords,
  loadLatestSync,
} from './store.mjs';

import { getRequestRole } from './auth.mjs';
import { indiaToday, validPrice } from './utils.mjs';

import { DISPLAY_NAMES } from './commodities.mjs';

import {
  calculatePrice,
  pricedRecord,
  marketIdentity,
  selectMarketSeries,
} from './pricing.mjs';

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

  const commodities = Object.entries(doc.district)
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

      const liveSeries = selectMarketSeries(
        liveByCommodity.get(key) || []
      ).map(row => ({
        date: row.price_date,
        market: row.market_name,
        variety: row.variety,
        grade: row.grade,
        source: 'data.gov.in',
        fetchedAt: row.last_fetched_at,

        ...pricedRecord(
          Number(row.modal_quintal) / 100,
          role,
          settings
        ),
      }));

      return {
        key,
        commodity: DISPLAY_NAMES[key] || entry.commodity,
        group: entry.group || null,
        series,
        liveSeries,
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

  let role;

  try {
  role = await getRequestRole(req);
} catch (error) {
  console.error('Auth verification failed:', error.message);

  return send(res, 401, {
    error: 'Unable to verify user session.',
  });
}

  try {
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
      const [records, settings, sync] = await Promise.all([
        loadLiveRecords(),
        loadPricingSettings(),
        loadLatestSync(),
      ]);

      const markup = role === 'owner' || role === 'guest'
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

      // Show latest available report for each market/variety/grade.
      const latest = new Map();
      const today = indiaToday();
      for (const row of records) {
        if (!row.market_name || !row.commodity_name || validPrice(row.modal_quintal) === null) continue;
        const date = row.price_date;
        if (!date || date > today) continue;
        const key = marketIdentity(row);
        const old = latest.get(key);
        if (!old || date > old.date) {
          latest.set(key, {
            commodity: row.commodity_name, category: row.commodity_group ?? null, market: row.market_name,
            variety: row.variety ?? null, grade: row.grade ?? null, date,
            min: convert(row.min_quintal), modal: convert(row.modal_quintal), max: convert(row.max_quintal),
          });
        }
      }

      return send(res, 200, {
        rows: [...latest.values()],
        role,
        fetchedAt: sync?.completed_at ?? null,
      });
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
