import { readFileSync, existsSync } from 'node:fs';

// Data.gov.in (Agmarknet daily mandi prices) client. This is the only live price source.
const DATA_GOV_RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070';
const DATA_GOV_LIMIT = 100;

function readEnvKey(name) {
  if (process.env[name]) return process.env[name];
  const envFile = new URL('../.env', import.meta.url);
  if (!existsSync(envFile)) return '';
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0 && trimmed.slice(0, eq).trim() === name) {
      return trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    }
  }
  return '';
}

function apiErrorMessage(body, source, status) {
  const message = body?.error?.message || body?.error || body?.message;
  return `${source} returned HTTP ${status}${message ? `: ${String(message).slice(0, 240)}` : ''}`;
}

async function getJson(url, options, source) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(25000) });
  } catch (error) {
    const message = error.name === 'TimeoutError' ? 'request timed out' : `network request failed (${error.cause?.code || error.name})`;
    throw new Error(`${source} ${message}`);
  }
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); }
  catch { throw new Error(`${source} returned invalid JSON (HTTP ${response.status})`); }
  if (!response.ok) throw new Error(apiErrorMessage(body, source, response.status));
  return { body, httpStatus: response.status };
}

export async function fetchDataGov({ state, district }) {
  const key = readEnvKey('DATAGOV_API_KEY');
  if (!key) throw new Error('DATAGOV_API_KEY is missing from .env');
  process.env.DATAGOV_API_KEY ||= key;
  const records = [];
  let offset = 0;
  let total = Infinity;
  for (let page = 0; offset < total && page < 50; page++) {
    const apiUrl = new URL(`https://api.data.gov.in/resource/${DATA_GOV_RESOURCE}`);
    apiUrl.searchParams.set('api-key', key);
    apiUrl.searchParams.set('format', 'json');
    apiUrl.searchParams.set('limit', String(DATA_GOV_LIMIT));
    apiUrl.searchParams.set('offset', String(offset));
    apiUrl.searchParams.set('filters[state.keyword]', state);
    apiUrl.searchParams.set('filters[district]', district);
    const { body } = await getJson(apiUrl, { headers: { accept: 'application/json' } }, 'data.gov.in');
    if (body.status && body.status !== 'ok') throw new Error(`data.gov.in API status: ${body.status}`);
    const rows = Array.isArray(body.records) ? body.records : [];
    records.push(...rows);
    total = Number(body.total ?? rows.length);
    if (!rows.length || rows.length < (Number(body.limit) || DATA_GOV_LIMIT)) break;
    offset += rows.length;
  }
  return { records };
}
