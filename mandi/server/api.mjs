import {
  loadDistrict,
  loadPricingSettings,

  loadLatestSync,
} from './store.mjs';

import {
  cached,
  preview,
  marketDays,
  chart,
  formatMarket,
  inspectHistory,
  clearHistoryCache,
} from './history.mjs';
import { getRequestIdentity } from './auth.mjs';
import { placeRetailOrder } from './orders.mjs';
import { indiaToday, validPrice } from './utils.mjs';

import { DISPLAY_NAMES } from './commodities.mjs';
import {
  loadRetailCatalogue
} from './retail-catalogue.mjs';

import {
  calculatePrice,
  pricedRecord,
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
  for (let offset = 0; ;) {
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

function toResponse(doc, liveRows, role, settings, sync, depth = 12) {
  const today = indiaToday();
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
      const series = entry.records.filter(
        ([date]) =>
          date <= today
      ).slice(-depth).map(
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
      const formatLiveRecord = row => formatMarket(row, role, settings);
      const liveSeries = selectMarketSeries(commodityRows).slice(-depth).map(formatLiveRecord);
      const marketSeries = groupMarketSeries(commodityRows).map(({ id, records }) => ({
        id, series: records.slice(-depth).map(formatLiveRecord),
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

  clearHistoryCache();
  return send(res, 200, result);
}

export async function gurgaonApi(req, res) {
  const url = new URL(req.url, 'http://localhost');

  let identity;
  let role;

  try {
    identity = await getRequestIdentity(req);
    role = identity.role;
    const mandiRoutes = [
      '/api/gurgaon',
      '/api/gurgaon/live'
    ];

    const retailerRoutes = [
      '/api/gurgaon/catalog'
    ];

    if (
      mandiRoutes.includes(url.pathname) &&
      !['guest', 'merchant', 'owner', 'admin'].includes(role)
    ) {
      return send(res, 403, {
        error: 'Mandi access is not allowed for this account.'
      });
    }

    if (
      retailerRoutes.includes(url.pathname) &&
      !['guest', 'consumer'].includes(role)
    ) {
      return send(res, 403, {
        error: 'Retailer access requires a Consumer account.'
      });
    }
  } catch {
    return send(res, 401, {
      error: 'Unable to verify user session.',
    });
  }

  try {
    if (url.pathname === '/api/gurgaon/owner-references') {
      if (role !== 'owner') {
        return send(res, 403, { error: 'Owner access required.' });
      }

      if (req.method !== 'GET') {
        return send(res, 405, { error: 'Use GET.' });
      }

      const [doc, rows, settings] = await Promise.all([
        loadDistrict(),
        preview(true),
        loadPricingSettings(),
      ]);
      const result = toResponse(doc, rows, 'owner', settings, null, 12);
      return send(res, 200, { role: 'owner', commodities: result.commodities });
    }

    if (url.pathname === '/api/gurgaon/orders') {
      if (role !== 'consumer') {
        return send(res, 403, { error: 'Consumer access required.' });
      }

      if (req.method !== 'POST') {
        return send(res, 405, {
          error: 'Use POST.',
        });
      }

      try {
        const result = await placeRetailOrder(
          req,
          identity,
          loadRetailCatalogue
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

    if (url.pathname === '/api/gurgaon/catalog') {

      const products = await loadRetailCatalogue();

      return send(res, 200, {

        role: 'consumer',

        unit: 'INR/KG',

        products: products.map(p => ({

          id: p.product_id,

          key: p.commodity_key,

          name: p.commodity_name,

          category: p.commodity_group,

          hindi_name: p.hindi_name,
          description: p.description,
          image_path: p.image_path,
          unit: p.unit,
          price_paise: p.unit_price_paise

        }))

      });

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

    const catalog = url.pathname === '/api/gurgaon/catalog';
    if (!catalog && url.pathname !== '/api/gurgaon') {
      return send(res, 404, {
        error: 'Unknown market route.',
      });
    }

    const view = url.searchParams.get('view');
    if (!catalog && view === 'history-audit') {
      if (!['owner', 'admin'].includes(role)) return send(res, 403, { error: 'Access denied.' });
      const offset = Number(url.searchParams.get('offset') || 0);
      const mode = url.searchParams.get('mode'), term = (url.searchParams.get('q') || '').trim();
      if (!['records', 'conflicts'].includes(mode) || !Number.isSafeInteger(offset) || offset < 0 || term.length > 100)
        return send(res, 400, { error: 'Invalid history query.' });
      return send(
        res,
        200,
        await inspectHistory(mode, offset, term, role)
      );
    }
    if (!catalog && view === 'chart') {
      const p = url.searchParams, key = p.get('key'), scope = p.get('scope'), days = Number(p.get('days'));
      if (!key || key.length > 160 || !['market', 'district'].includes(scope) || ![7, 30, 90, 180, 36600].includes(days))
        return send(res, 400, { error: 'Invalid chart selection.' });
      const labels = ['market', 'variety', 'grade'].map(k => p.get(k) || '');
      if (labels.some(v => v.length > 220) || scope === 'market' && !labels[0]) return send(res, 400, { error: 'Invalid market selection.' });
      const source = scope === 'market' ? marketDays(key, ...labels, days) : loadDistrict(key).then(doc => (Object.hasOwn(doc.district, key) ? doc.district[key].records : []).map(([price_date, modal_quintal, , source]) => ({ price_date, modal_quintal, source: source || 'agmarknet-csv', market_name: 'Gurgaon District' })));
      const [rows, settings] = await Promise.all([source, loadPricingSettings()]);
      return send(res, 200, chart(rows, days, role, settings));
    }

    const [doc, liveRows, settings, sync] =
      await Promise.all([
        cached('district', loadDistrict),
        preview(),
        loadPricingSettings(),
        loadLatestSync(),
      ]);

    return send(
      res,
      200,
      toResponse(doc, liveRows, catalog ? 'consumer' : role, settings, sync, catalog ? 2 : 12)
    );

  } catch (error) {
    console.error('Mandi API failed:', error?.message);

    return send(res, 502, {
      error: 'Price service temporarily unavailable.',
    });
  }
}
