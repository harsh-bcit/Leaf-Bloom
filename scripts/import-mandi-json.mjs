import { readFileSync, existsSync } from 'node:fs';
import { normalizeCommodity, DISPLAY_NAMES } from '../server/commodities.mjs';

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

function extractRowsFromJson(filePath) {
  const raw = readFileSync(filePath, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const lastBrace = raw.lastIndexOf('}');
    if (lastBrace < 0) return [];
    parsed = JSON.parse(raw.slice(0, lastBrace + 1));
  }

  const out = [];
  const nowIso = new Date().toISOString();

  // Case 1: gurgaon-history-2026.json -> { meta: { columns: ["market","commodity","variety","grade","date","min","modal","max"] }, rows: [...] }
  if (parsed && Array.isArray(parsed.rows)) {
    const cols = Array.isArray(parsed.meta?.columns) ? parsed.meta.columns : [];
    const idxMarket = cols.indexOf('market') >= 0 ? cols.indexOf('market') : 0;
    const idxCommodity = cols.indexOf('commodity') >= 0 ? cols.indexOf('commodity') : 1;
    const idxDate = cols.indexOf('date') >= 0 ? cols.indexOf('date') : 4;
    const idxModal = cols.indexOf('modal') >= 0 ? cols.indexOf('modal') : 6;

    for (const r of parsed.rows) {
      if (!Array.isArray(r)) continue;
      const priceDate = String(r[idxDate] || '').slice(0, 10);
      const commodityName = String(r[idxCommodity] || '').trim();
      const commodityKey = normalizeCommodity(commodityName);
      const modalQuintal = Number(r[idxModal]);
      const marketName = String(r[idxMarket] || 'Gurgaon').trim() || 'Gurgaon';

      if (!/^\d{4}-\d{2}-\d{2}$/.test(priceDate) || !commodityKey || !Number.isFinite(modalQuintal) || modalQuintal <= 0) continue;

      out.push({
        price_date: priceDate,
        commodity_key: commodityKey,
        commodity_name: DISPLAY_NAMES[commodityKey] || commodityName,
        commodity_group: null,
        market_name: marketName,
        modal_quintal: modalQuintal,
        arrival_mt: null,
        source: 'agmarknet-history-json',
        updated_at: nowIso,
      });
    }
  }

  // Case 2: gurgaon-store.json -> { district: { district: { [key]: { commodity, group, records: [[date, quintal, arrival, ...]] } } } }
  const districtMap = parsed?.district?.district && typeof parsed.district.district === 'object'
    ? parsed.district.district
    : (parsed?.district && typeof parsed.district === 'object' && !Array.isArray(parsed.district) ? parsed.district : null);

  if (districtMap) {
    for (const [rawKey, entry] of Object.entries(districtMap)) {
      if (!entry || !Array.isArray(entry.records)) continue;
      const commodityKey = normalizeCommodity(rawKey || entry.commodity);
      if (!commodityKey) continue;
      const commodityName = DISPLAY_NAMES[commodityKey] || String(entry.commodity || commodityKey).trim();
      const commodityGroup = entry.group ? String(entry.group).trim() : null;

      for (const rec of entry.records) {
        if (!Array.isArray(rec)) continue;
        const priceDate = String(rec[0] || '').slice(0, 10);
        const modalQuintal = Number(rec[1]);
        const arrivalRaw = rec[2];
        const arrivalMt = arrivalRaw == null || arrivalRaw === '' || !Number.isFinite(Number(arrivalRaw))
          ? null
          : Number(arrivalRaw);
        const recSource = typeof rec[3] === 'string' && rec[3].trim() ? rec[3].trim() : 'agmarknet-store-json';

        if (!/^\d{4}-\d{2}-\d{2}$/.test(priceDate) || !Number.isFinite(modalQuintal) || modalQuintal <= 0) continue;

        out.push({
          price_date: priceDate,
          commodity_key: commodityKey,
          commodity_name: commodityName,
          commodity_group: commodityGroup,
          market_name: 'Gurgaon',
          modal_quintal: modalQuintal,
          arrival_mt: arrivalMt,
          source: recSource,
          updated_at: nowIso,
        });
      }
    }
  }

  return out;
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
    throw new Error(`Upsert failed (${res.status}): ${text.slice(0, 200)}`);
  }
}

async function main() {
  loadDotEnv();
  const url = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    || process.env.SUPABASE_ANON_KEY
    || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_ANON_KEY) in .env first.');
    process.exit(1);
  }

  const files = process.argv.slice(2);
  if (!files.length) {
    console.error('Usage: node scripts/import-mandi-json.mjs <file1.json> [file2.json ...]');
    process.exit(1);
  }

  const allRows = [];
  for (const f of files) {
    const rows = extractRowsFromJson(f);
    console.log(`Parsed ${rows.length} rows from ${f}`);
    allRows.push(...rows);
  }

  const deduped = new Map();
  for (const r of allRows) {
    deduped.set(`${r.price_date}::${r.commodity_key}::${r.market_name}`, r);
  }
  const finalRows = [...deduped.values()];

  const chunkSize = 200;
  for (let i = 0; i < finalRows.length; i += chunkSize) {
    await upsertBatch(url, key, finalRows.slice(i, i + chunkSize));
  }

  console.log(`Synced ${finalRows.length} unique rows to Supabase mandi_records.`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});