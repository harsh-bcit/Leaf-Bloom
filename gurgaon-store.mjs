import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';

// Persistence for price records.
//  - Vercel: Upstash Redis over REST (Vercel Marketplace "Upstash Redis" / KV). The function filesystem is
//    read-only and ephemeral there, so files cannot hold updates.
//  - Local (server.js): a JSON file at data/gurgaon-store.json.
// Without a persistent backend on Vercel the app serves the bundled seed read-only and never pretends to save.
const SEED_FILE = new URL('./data/gurgaon-seed.json', import.meta.url);
const LOCAL_FILE = new URL('./data/gurgaon-store.json', import.meta.url);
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

export async function loadDistrict() {
  return (await read('district')) || loadSeed();
}
export const saveDistrict = doc => write('district', doc);
export const loadMarket = async key => (await read('market:' + key)) || null;
export const saveMarket = (key, doc) => write('market:' + key, doc);
export const loadStatus = async () => (await read('status')) || {};
export const saveStatus = doc => write('status', doc);
