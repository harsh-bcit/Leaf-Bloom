import { normalizeCommodity } from './commodities.mjs';

function supabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    return null;
  }

  return {
    url: url.replace(/\/+$/, ''),
    key,
  };
}

async function loadFromSupabase(detailKey) {
  const cfg = supabaseConfig();
  if (!cfg) {
    throw new Error('Supabase configuration is missing');
  }

  const pageSize = 1000;
  const rows = [];
  let offset = 0;

  while (true) {
    const params = new URLSearchParams({
      select: 'price_date,commodity_key,commodity_name,commodity_group,modal_quintal,source',
      order: 'price_date.asc,commodity_key.asc,market_name.asc',
      limit: String(pageSize),
      offset: String(offset),
    });

    if (detailKey) params.set('commodity_key','eq.'+detailKey);
    const relation=detailKey?'mandi_records':'lb_district_preview_v1';
    const endpoint =
      `${cfg.url}/rest/v1/${relation}?${params}`;

    const res = await fetch(endpoint, {
      headers: {
        apikey: cfg.key,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(
        `Supabase read failed (${res.status}): ${errText.slice(0, 140)}`
      );
    }

    const page = await res.json();

    if (!Array.isArray(page)) {
      throw new Error('Invalid Supabase response');
    }

    if (page.length === 0) break;

    rows.push(...page);
    offset += page.length;
  }

  console.log(`[Supabase] Total records fetched: ${rows.length}`);

  if (!rows.length) return null;

  const base = {
    district: {}
  };
  const groupedByCommodity = new Map();
  const seen = new Set();

  for (const r of rows) {
    const date = String(r.price_date || '').slice(0, 10);
    const key = normalizeCommodity(r.commodity_key || r.commodity_name);
    const quintal = Number(r.modal_quintal);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !key || !Number.isFinite(quintal) || quintal <= 0) continue;

    const recordKey = `${key}::${date}`;
    if (seen.has(recordKey)) throw new Error(`Duplicate district price: ${recordKey}`);
    seen.add(recordKey);

    const item = groupedByCommodity.get(key) ?? {
      commodity: r.commodity_name || key,
      group: r.commodity_group || null,
      records: [],
    };
    item.records.push([date, quintal, null, r.source || 'supabase-mandi']);
    groupedByCommodity.set(key, item);
  }

  for (const [key, data] of groupedByCommodity.entries()) {
    data.records.sort((a, b) => a[0].localeCompare(b[0]));
    base.district[key] = data;
  }

  return base;
}

let lastDistrictSource = 'none';

export function getDistrictSource() {
  return lastDistrictSource;
}

export async function loadDistrict(detailKey) {
  lastDistrictSource = 'none';

  const fromSb = await loadFromSupabase(detailKey);

  if (!fromSb) {
    return { district: {} };
  }

  lastDistrictSource = 'supabase';
  return fromSb;
}

export async function loadPricingSettings() {
  const cfg = supabaseConfig();
  if (!cfg) throw new Error('Supabase configuration is missing');

  const response = await fetch(
    `${cfg.url}/rest/v1/pricing_settings?id=eq.1&select=merchant_markup,consumer_markup,updated_at`,
    {
      headers: { apikey: cfg.key, Accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    }
  );
  if (!response.ok) throw new Error(`Pricing settings fetch failed (${response.status})`);

  const [settings] = await response.json();
  if (!settings) throw new Error('Pricing settings not found');

  return {
    merchantMarkup: Number(settings.merchant_markup),
    consumerMarkup: Number(settings.consumer_markup),
    updatedAt: settings.updated_at,
  };
}

export async function loadLiveRecords() {
  const cfg = supabaseConfig();

  if (!cfg) {
    throw new Error('Supabase configuration missing');
  }

  const rows = [];
  let offset = 0;

  while (true) {
    const params = new URLSearchParams({
      select: [
        'id',
        'price_date',
        'commodity_key',
        'commodity_name',
        'commodity_group',
        'market_name',
        'variety',
        'grade',
        'min_quintal',
        'modal_quintal',
        'max_quintal',
        'last_fetched_at',
        'updated_at',
        'source',
      ].join(','),

      order: 'price_date.asc,id.asc',
      limit: '1000',
      offset: String(offset),
    });

    const response = await fetch(
      `${cfg.url}/rest/v1/mandi_live_records?${params}`,
      {
        headers: {
          apikey: cfg.key,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(15000),
      }
    );

    if (!response.ok) {
      throw new Error('Live records fetch failed');
    }

    const page = await response.json();

    if (!Array.isArray(page)) {
      throw new Error('Invalid live records response');
    }

    if (!page.length) break;

    rows.push(...page);
    offset += page.length;
  }

  return rows;
}

export async function loadLatestSync() {
  const cfg = supabaseConfig();

  if (!cfg) {
    throw new Error('Supabase configuration missing');
  }

  const response = await fetch(
    `${cfg.url}/rest/v1/mandi_sync_logs` +
    '?status=eq.success' +
    '&select=started_at,completed_at' +
    '&order=completed_at.desc&limit=1',
    {
      headers: {
        apikey: cfg.key,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!response.ok) {
    throw new Error('Sync status fetch failed');
  }

  const rows = await response.json();

  return rows[0] || null;
}
