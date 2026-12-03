import { readFileSync, existsSync } from 'node:fs';
import { fetchDataGov } from '../server/mandi-client.mjs';
import { normalizeCommodity, DISPLAY_NAMES } from '../server/commodities.mjs';
import { validPrice, fromDataGovDate, isGurgaon, indiaToday, LOCATION } from '../server/updater.mjs';

function loadDotEnv() {
  const envPath = new URL('../.env', import.meta.url);
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      process.env[k] ||= v;
    }
  }
}

function buildRowsFromApi(records, today) {
  const grouped = new Map();
  const nowIso = new Date().toISOString();

  for (const r of records) {
    if (!isGurgaon(r)) continue;
    const priceDate = fromDataGovDate(r.arrival_date);
    const modalQuintal = validPrice(r.modal_price);
    const rawCommodity = String(r.commodity || '').trim();
    const commodityKey = normalizeCommodity(rawCommodity);
    const marketName = String(r.market || 'Gurgaon').trim() || 'Gurgaon';

    if (!priceDate || priceDate > today || modalQuintal === null || !commodityKey) continue;

    const mapKey = `${priceDate}::${commodityKey}::${marketName}`;
    const cur = grouped.get(mapKey) ?? {
      price_date: priceDate,
      commodity_key: commodityKey,
      commodity_name: DISPLAY_NAMES[commodityKey] || rawCommodity,
      commodity_group: null,
      market_name: marketName,
      sumModal: 0,
      count: 0,
      source: 'data.gov.in',
      updated_at: nowIso,
    };

    cur.sumModal += modalQuintal;
    cur.count += 1;
    grouped.set(mapKey, cur);
  }

  return [...grouped.values()].map(item => ({
    price_date: item.price_date,
    commodity_key: item.commodity_key,
    commodity_name: item.commodity_name,
    commodity_group: item.commodity_group,
    market_name: item.market_name,
    modal_quintal: Number((item.sumModal / item.count).toFixed(2)),
    arrival_mt: null,
    source: item.source,
    updated_at: item.updated_at,
  }));
}

async function upsertBatch(url, key, batch) {
  const endpoint = `${url.replace(/\/+$/, '')}/rest/v1/mandi_records?on_conflict=price_date,commodity_key,market_name`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify(batch),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Supabase upsert failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

async function main() {
  loadDotEnv();
  const url = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    || process.env.SUPABASE_ANON_KEY
    || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.error('Missing SUPABASE_URL or Supabase key in .env');
    process.exit(1);
  }
  if (!process.env.DATAGOV_API_KEY) {
    console.error('Missing DATAGOV_API_KEY in .env');
    process.exit(1);
  }

  const { records } = await fetchDataGov(LOCATION);
  const today = indiaToday();
  const rows = buildRowsFromApi(records, today);

  const chunkSize = 200;
  for (let i = 0; i < rows.length; i += chunkSize) {
    await upsertBatch(url, key, rows.slice(i, i + chunkSize));
  }

  console.log(`Synced ${rows.length} API rows (${today}) to Supabase mandi_records.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});