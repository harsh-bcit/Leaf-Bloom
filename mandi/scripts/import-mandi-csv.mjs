import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { normalizeCommodity } from '../server/commodities.mjs';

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

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function toIsoDate(val) {
  const s = String(val || '').trim();
  const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return null;
}

function parseCsvFile(filePath) {
  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let headerIdx = -1;
  let headers = [];

  for (let i = 0; i < Math.min(lines.length, 6); i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.includes('Commodity') && cols.includes('Date')) {
      headerIdx = i;
      headers = cols;
      break;
    }
  }
  if (headerIdx < 0) return [];

  const idxState = headers.indexOf('State/UT');
  const idxDistrict = headers.indexOf('District');
  const idxGroup = headers.indexOf('Commodity Group');
  const idxCommodity = headers.indexOf('Commodity');
  const idxDate = headers.indexOf('Date');
  const idxArrival = headers.findIndex(h => h.toLowerCase().startsWith('arrival quantity'));
  const idxModal = headers.findIndex(h => h.toLowerCase().startsWith('modal price'));

  const rows = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]);
    if (cols.length < 5) continue;

    const state = idxState >= 0 ? cols[idxState] : 'Haryana';
    const district = idxDistrict >= 0 ? cols[idxDistrict] : 'Gurgaon';
    if (state && !/haryana/i.test(state)) continue;
    if (district && !/(gurgaon|gurugram)/i.test(district)) continue;

    const priceDate = toIsoDate(cols[idxDate]);
    const commodityName = String(cols[idxCommodity] || '').trim();
    const commodityKey = normalizeCommodity(commodityName);
    const modalQuintal = Number(cols[idxModal]);
    const arrivalRaw = idxArrival >= 0 ? Number(cols[idxArrival]) : null;
    const arrivalMt = arrivalRaw !== null && Number.isFinite(arrivalRaw) ? arrivalRaw : null;

    if (!priceDate || !commodityKey || !Number.isFinite(modalQuintal) || modalQuintal <= 0) continue;

    rows.push({
      price_date: priceDate,
      commodity_key: commodityKey,
      commodity_name: commodityName,
      commodity_group: idxGroup >= 0 ? (cols[idxGroup] || null) : null,
      market_name: district || 'Gurgaon',
      modal_quintal: modalQuintal,
      arrival_mt: arrivalMt,
      source: 'agmarknet-csv',
      updated_at: new Date().toISOString(),
    });
  }
  return rows;
}

function collectCsvFiles(targetPath) {
  const st = statSync(targetPath);
  if (st.isFile()) return extname(targetPath).toLowerCase() === '.csv' ? [targetPath] : [];
  if (!st.isDirectory()) return [];
  const files = [];
  for (const entry of readdirSync(targetPath)) {
    const full = join(targetPath, entry);
    const s = statSync(full);
    if (s.isDirectory()) files.push(...collectCsvFiles(full));
    else if (extname(entry).toLowerCase() === '.csv') files.push(full);
  }
  return files;
}

async function upsertBatch(url, key, batch) {
  const endpoint = `${url.replace(/\/+$/, '')}/rest/v1/mandi_records?on_conflict=price_date,commodity_key,market_name`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      apikey: key,
      // Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=minimal',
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

  const targets = process.argv.slice(2);
  if (!targets.length) {
    console.error('Usage: node scripts/import-mandi-csv.mjs <file.csv | folder> [more.csv ...]');
    process.exit(1);
  }

  const allRows = [];
  for (const t of targets) {
    for (const f of collectCsvFiles(t)) {
      const parsed = parseCsvFile(f);
      console.log(`Parsed ${parsed.length} rows from ${f}`);
      allRows.push(...parsed);
    }
  }

  // Deduplicate by unique key inside the batch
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
