import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
import { normalizeCommodity } from './commodities.mjs';

// Persistence for price records.
//  - Vercel: Upstash Redis over REST (Vercel Marketplace "Upstash Redis" / KV). The function filesystem is
//    read-only and ephemeral there, so files cannot hold updates.
//  - Local (server.js): a JSON file at data/gurgaon-store.json.
// Without a persistent backend on Vercel the app serves the bundled seed read-only and never pretends to save.
const SEED_FILE = new URL('../data/gurgaon-seed.json', import.meta.url);
const LOCAL_FILE = new URL('../data/gurgaon-store.json', import.meta.url);
const KEY = 'leafbloom:gurgaon:v1:';

const kvUrl = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const kvToken = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export function backend() {
  if (kvUrl() && kvToken()) return 'redis';
  return process.env.VERCEL ? 'none' : 'file';
}
export const isPersistent = () => backend() !== 'none';

async function redis(command) {
  const response = await fetch(kvUrl(), {
    method: 'POST', headers: { Authorization: `Bearer ${kvToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command), signal: AbortSignal.timeout(15000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.error) throw new Error('Price store error: ' + String(body.error || response.status).slice(0, 120));
  return body.result;
}

let seedCache;
export function loadSeed() {
  seedCache ??= JSON.parse(readFileSync(SEED_FILE, 'utf8'));
  return structuredClone(seedCache);
}

// Whole-document read/write. Documents are small (a year of district prices is ~200 KB), so one key per document.
//   'district'       -> { meta, district: { [commodityKey]: { commodity, records: [[date, modalRsQuintal, arrivalMT|null, source?]] } } }
//   'market:<key>'   -> { market, series: { [commodityKey]: [[date, modalRsQuintal]] } }   (individual mandis, kept apart)
//   'status'         -> { checkedAt, updatedAt, lastError, lastUpdate }
async function read(name) {
  const mode = backend();
  if (mode === 'redis') {
    const raw = await redis(['GET', KEY + name]);
    return raw ? JSON.parse(raw) : null;
  }
  if (mode === 'file' && existsSync(LOCAL_FILE)) {
    return JSON.parse(readFileSync(LOCAL_FILE, 'utf8'))[name] ?? null;
  }
  return null;
}

async function write(name, value) {
  const mode = backend();
  if (mode === 'redis') return redis(['SET', KEY + name, JSON.stringify(value)]);
  if (mode === 'file') {
    const all = existsSync(LOCAL_FILE) ? JSON.parse(readFileSync(LOCAL_FILE, 'utf8')) : {};
    all[name] = value;
    mkdirSync(dirname(LOCAL_FILE.pathname), { recursive: true });
    writeFileSync(LOCAL_FILE, JSON.stringify(all));
    return;
  }
  throw new Error('No persistent price store is configured, so updates cannot be saved.');
}

// Brings the bundled report data into a stored document, so a rebuilt seed (new months, new vegetables) shows up
// even when a store already exists. A stored record is kept as is, except a derived data.gov.in point is replaced
// by the official report figure for the same date. Nothing stored is ever deleted.
export function mergeSeed(stored, seed) {
  stored.meta = seed.meta;
  for (const [key, s] of Object.entries(seed.district)) {
    const entry = (stored.district[key] ??= { commodity: s.commodity, group: s.group, records: [] });
    entry.group ??= s.group;
    const byDate = new Map(entry.records.map(r => [r[0], r]));
    for (const rec of s.records) {
      const have = byDate.get(rec[0]);
      if (!have || have[3] === 'data.gov.in') byDate.set(rec[0], rec);
    }
    entry.records = [...byDate.values()].sort((a, b) => a[0].localeCompare(b[0]));
  }
  return stored;
}

function supabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    || process.env.SUPABASE_ANON_KEY
    || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

async function loadFromSupabase() {
  const cfg = supabaseConfig();
  if (!cfg) return null;

  const endpoint = `${cfg.url}/rest/v1/mandi_records?select=price_date,commodity_key,commodity_name,commodity_group,modal_quintal,arrival_mt,source&order=price_date.asc`;
  const res = await fetch(endpoint, {
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Supabase read failed (${res.status}): ${errText.slice(0, 140)}`);
  }

  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) return null;

  const base = loadSeed();
  const byKeyDate = new Map();

  for (const r of rows) {
    const date = String(r.price_date || '').slice(0, 10);
    const key = normalizeCommodity(r.commodity_key || r.commodity_name);
    const quintal = Number(r.modal_quintal);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !key || !Number.isFinite(quintal) || quintal <= 0) continue;

    const arrival = r.arrival_mt == null || r.arrival_mt === '' ? null : Number(r.arrival_mt);
    const arrivalVal = arrival !== null && Number.isFinite(arrival) ? arrival : null;
    const source = r.source || 'supabase-mandi';

    const slotKey = `${key}::${date}`;
    const cur = byKeyDate.get(slotKey) ?? {
      key,
      commodity: r.commodity_name || key,
      group: r.commodity_group || null,
      date,
      weightedSum: 0,
      arrivalSum: 0,
      modalSum: 0,
      count: 0,
      source,
    };

    if (arrivalVal !== null && arrivalVal > 0) {
      cur.weightedSum += quintal * arrivalVal;
      cur.arrivalSum += arrivalVal;
    }
    cur.modalSum += quintal;
    cur.count += 1;
    if (arrivalVal !== null) {
      cur.latestArrival = (cur.latestArrival ?? 0) + arrivalVal;
    }
    byKeyDate.set(slotKey, cur);
  }

  if (!byKeyDate.size) return null;

  const groupedByCommodity = new Map();
  for (const item of byKeyDate.values()) {
    const finalQuintal = item.arrivalSum > 0 ? item.weightedSum / item.arrivalSum : item.modalSum / item.count;
    const finalArrival = item.arrivalSum > 0 ? item.arrivalSum : null;
    const list = groupedByCommodity.get(item.key) ?? {
      commodity: item.commodity,
      group: item.group,
      records: [],
    };
    if (!list.group && item.group) list.group = item.group;
    list.records.push([item.date, Number(finalQuintal.toFixed(2)), finalArrival, item.source]);
    groupedByCommodity.set(item.key, list);
  }

  for (const [key, data] of groupedByCommodity.entries()) {
    data.records.sort((a, b) => a[0].localeCompare(b[0]));
    const existing = base.district[key];
    if (!existing) {
      base.district[key] = data;
    } else {
      existing.group ??= data.group;
      const dateMap = new Map(existing.records.map(rec => [rec[0], rec]));
      for (const rec of data.records) {
        dateMap.set(rec[0], rec);
      }
      existing.records = [...dateMap.values()].sort((a, b) => a[0].localeCompare(b[0]));
    }
  }

  return base;
}

let lastDistrictSource = 'folder';

export function getDistrictSource() {
  return lastDistrictSource;
}

export async function loadDistrict() {
  const fromSb = await loadFromSupabase().catch(() => null);
  if (fromSb) {
    lastDistrictSource = 'supabase';
    return fromSb;
  }

  const stored = await read('district');
  if (stored) {
    lastDistrictSource = 'server';
    return mergeSeed(stored, loadSeed());
  }

  lastDistrictSource = 'folder';
  return loadSeed();
}
export const saveDistrict = doc => write('district', doc);
export const loadMarket = async key => (await read('market:' + key)) || null;
export const saveMarket = (key, doc) => write('market:' + key, doc);
export const loadStatus = async () => (await read('status')) || {};
export const saveStatus = doc => write('status', doc);
