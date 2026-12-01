const DATA_GOV_RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070';
const DATA_GOV_LIMIT = 10;
const BHAV_LIMIT = 100;

function indiaDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
}

function parseDataGovDate(value) {
  const match = typeof value === 'string' && value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

function normalizeUnit(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const unit = value.trim().toLowerCase().replace(/\s+/g, '');
  if (/quintal|qtl/.test(unit)) return 'INR/QUINTAL';
  if (/kilogram|(^|\/)kg($|\/)/.test(unit)) return 'INR/KG';
  if (/number|piece|each|count/.test(unit)) return 'INR/NUMBER';
  return value;
}

function toPerKg(prices, unit, currency) {
  const normalizedUnit = normalizeUnit(unit);
  if (currency !== 'INR' || !normalizedUnit) return null;
  const factor = normalizedUnit === 'INR/QUINTAL' ? 0.01 : normalizedUnit === 'INR/KG' ? 1 : null;
  if (factor === null) return null;
  const values = {};
  for (const [name, value] of Object.entries(prices)) {
    const present = value != null && String(value).trim() !== '';
    values[name] = present && Number.isFinite(Number(value)) ? Number(value) * factor : null;
  }
  return values;
}

function freshnessStatus(marketDate, declaredFreshness) {
  const declared = String(declaredFreshness || '').toUpperCase();
  if (declared === 'STALE') return 'STALE';
  if (declared === 'HISTORICAL') return 'HISTORICAL';
  if (!marketDate) return 'MISSING_DATE';
  if (marketDate === indiaDate()) return 'CURRENT';
  if (marketDate < indiaDate()) return 'HISTORICAL';
  return 'MISSING_DATE';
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
    const message = error.name === 'TimeoutError' ? 'request timed out' : 'network request failed';
    throw new Error(`${source} ${message}`);
  }
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); }
  catch { throw new Error(`${source} returned invalid JSON (HTTP ${response.status})`); }
  if (!response.ok) throw new Error(apiErrorMessage(body, source, response.status));
  return { body, httpStatus: response.status };
}

export async function fetchDataGov({ state, district, markets = [], commodities = [] }) {
  const key = process.env.DATAGOV_API_KEY;
  if (!key) throw new Error('DATAGOV_API_KEY is missing from .env');
  const pages = [];
  const records = [];
  let offset = 0;
  let total = Infinity;
  let httpStatus = null;
  const started = performance.now();

  while (offset < total && pages.length < 100) {
    const apiUrl = new URL(`https://api.data.gov.in/resource/${DATA_GOV_RESOURCE}`);
    apiUrl.searchParams.set('api-key', key);
    apiUrl.searchParams.set('format', 'json');
    apiUrl.searchParams.set('limit', String(DATA_GOV_LIMIT));
    apiUrl.searchParams.set('offset', String(offset));
    apiUrl.searchParams.set('filters[state.keyword]', state);
    apiUrl.searchParams.set('filters[district]', district);
    if (markets.length === 1) apiUrl.searchParams.set('filters[market]', markets[0]);
    if (commodities.length === 1) apiUrl.searchParams.set('filters[commodity]', commodities[0]);

    const result = await getJson(apiUrl, { headers: { accept: 'application/json' } }, 'data.gov.in');
    httpStatus = result.httpStatus;
    const body = result.body;
    if (body.status && body.status !== 'ok') throw new Error(`data.gov.in API status: ${body.status}`);
    const pageRecords = Array.isArray(body.records) ? body.records : [];
    pages.push(body);
    records.push(...pageRecords);
    total = Number(body.total ?? pageRecords.length);
    const pageLimit = Number(body.limit) || DATA_GOV_LIMIT;
    if (!pageRecords.length || pageRecords.length < pageLimit) break;
    offset += pageRecords.length;
  }

  return {
    httpStatus,
    responseTimeMs: Math.round(performance.now() - started),
    total: Number.isFinite(total) ? total : records.length,
    records,
    pages
  };
}

export async function fetchMandiBhav({ state, district, markets = [], commodities = [] }) {
  const key = process.env.MANDI_API_KEY;
  if (!key) throw new Error('MANDI_API_KEY is missing from .env');
  const pages = [];
  const records = [];
  const started = performance.now();
  let pageNumber = 1;
  let pageCount = 1;
  let meta = null;
  let httpStatus = null;

  while (pageNumber <= pageCount && pageNumber <= 100) {
    if (pageNumber > 1) await new Promise(resolve => setTimeout(resolve, 1100));
    const apiUrl = new URL('https://mandibhavaajka.com/api/v1/prices/latest');
    apiUrl.searchParams.set('state', state);
    apiUrl.searchParams.set('district', district);
    apiUrl.searchParams.set('limit', String(BHAV_LIMIT));
    apiUrl.searchParams.set('page', String(pageNumber));
    if (markets.length === 1) apiUrl.searchParams.set('mandi', markets[0]);
    if (commodities.length === 1) apiUrl.searchParams.set('commodity', commodities[0]);

    const result = await getJson(apiUrl, {
      headers: { accept: 'application/json', authorization: `Bearer ${key}` }
    }, 'MandiBhavAajKa');
    httpStatus = result.httpStatus;
    const body = result.body;
    const pageRecords = Array.isArray(body.data) ? body.data : Array.isArray(body.records) ? body.records : [];
    meta = body.meta || meta;
    pages.push(body);
    records.push(...pageRecords);
    pageCount = Number(meta?.totalPages) || 1;
    pageNumber += 1;
  }

  return {
    httpStatus,
    responseTimeMs: Math.round(performance.now() - started),
    total: Number(meta?.total ?? records.length),
    meta,
    records,
    pages
  };
}

function normalizeCommodity(value) {
  const name = String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const aliases = new Map([
    ['raddish', 'radish'], ['radish (daikon)', 'radish'],
    ['cucumbar(kheera)', 'cucumber'], ['cucumber', 'cucumber'],
    ['green chilli', 'green chili'], ['green chilly', 'green chili'], ['green chili', 'green chili'],
    ['pea pod/pea cod/हरी मटर', 'green peas'], ['green peas', 'green peas'],
    ['methi(leaves)', 'fenugreek leaves'], ['fenugreek leaves', 'fenugreek leaves'],
    ['capsicum', 'capsicum'], ['bell pepper (capsicum)', 'capsicum'],
    ['brinjal', 'brinjal'], ['eggplant (brinjal or aubergine)', 'brinjal']
  ]);
  return aliases.get(name) || name;
}

function normalizeMarket(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function normalizeDataGov(record, retrievedAt) {
  const marketDate = parseDataGovDate(record.arrival_date);
  // The data.gov.in Agmarknet daily-price resource publishes Rs./Quintal and omits unit fields.
  const originalUnit = record.price_unit ?? record.priceUnit ?? record.price_unit_name ?? 'Rs/Quintal';
  const currency = record.currency ?? 'INR';
  const prices = { min: record.min_price, modal: record.modal_price, max: record.max_price };
  return {
    source: 'data.gov.in', sourceRecordId: record.id ?? null,
    commodity: record.commodity ?? '', hindiCommodityName: null,
    commodityKey: normalizeCommodity(record.commodity),
    state: record.state ?? '', district: record.district ?? '', market: record.market ?? '',
    marketKey: normalizeMarket(record.market), marketDate,
    variety: record.variety ?? null, grade: record.grade ?? null,
    prices, currency, originalUnit, normalizedUnit: normalizeUnit(originalUnit),
    normalizedPricesPerKg: toPerKg(prices, originalUnit, currency),
    freshness: freshnessStatus(marketDate, null), publishedAt: null, retrievedAt,
    raw: record
  };
}

export function normalizeMandiBhav(record, retrievedAt) {
  const marketDate = typeof record.marketDate === 'string' ? record.marketDate.slice(0, 10) : null;
  const prices = { min: record.prices?.min ?? null, modal: record.prices?.modal ?? null, max: record.prices?.max ?? null };
  const currency = record.prices?.currency ?? null;
  const originalUnit = record.prices?.unit ?? null;
  const provenance = record.provenance || {};
  return {
    source: 'MandiBhavAajKa', sourceRecordId: record.id ?? null,
    commodity: record.commodity?.name ?? '', hindiCommodityName: record.commodity?.hindiName ?? null,
    commodityKey: normalizeCommodity(record.commodity?.name),
    state: record.location?.state ?? '', district: record.location?.district ?? '',
    market: record.market?.name ?? '', marketKey: normalizeMarket(record.market?.name),
    marketDate, variety: record.variety ?? null, grade: record.grade ?? null,
    prices, currency, originalUnit, normalizedUnit: normalizeUnit(originalUnit),
    normalizedPricesPerKg: toPerKg(prices, originalUnit, currency),
    freshness: freshnessStatus(marketDate, provenance.freshness),
    provenance: {
      provider: provenance.provider ?? null,
      sourceType: provenance.sourceType ?? null,
      provenanceType: provenance.provenanceType ?? null,
      sourceName: provenance.sourceName ?? null,
      sourceUrl: provenance.sourceUrl ?? null,
      freshness: provenance.freshness ?? null
    },
    publishedAt: provenance.publishedAt ?? record.publishedAt ?? null,
    retrievedAt: retrievedAt || null, raw: record
  };
}

function signature(record) {
  return [record.state, record.district, record.marketKey, record.commodityKey, record.marketDate,
    record.variety || '', record.grade || '', record.prices.min ?? '', record.prices.modal ?? '', record.prices.max ?? '']
    .map(value => String(value).trim().toLowerCase()).join('|');
}

function duplicateCounts(records) {
  const seen = new Set();
  let duplicates = 0;
  for (const record of records) {
    const key = signature(record);
    if (seen.has(key)) duplicates += 1;
    else seen.add(key);
  }
  return duplicates;
}

function comparable(a, b) {
  return a.currency && a.currency === b.currency && a.normalizedUnit && a.normalizedUnit === b.normalizedUnit;
}

function diffRecord(status, dataGov, mandiBhav, reason = null) {
  const row = { status, reason, dataGov, mandiBhav, difference: null, percentageDifference: null, comparisonUnit: null };
  if (status !== 'MATCHED' || !dataGov || !mandiBhav || !comparable(dataGov, mandiBhav)) return row;
  const usePerKg = dataGov.normalizedPricesPerKg && mandiBhav.normalizedPricesPerKg;
  const a = usePerKg ? dataGov.normalizedPricesPerKg.modal : dataGov.prices.modal;
  const b = usePerKg ? mandiBhav.normalizedPricesPerKg.modal : mandiBhav.prices.modal;
  if (!Number.isFinite(Number(a)) || !Number.isFinite(Number(b))) return { ...row, status: 'UNIT_MISMATCH', reason: 'Modal price is missing or invalid.' };
  row.difference = Number(b) - Number(a);
  row.percentageDifference = Number(a) === 0 ? null : ((Number(b) - Number(a)) / Number(a)) * 100;
  row.comparisonUnit = usePerKg ? 'INR/KG' : dataGov.normalizedUnit;
  return row;
}

export function compareRecords(dataGovRecords, mandiRecords, { state, district, markets = [], commodities = [] }) {
  const marketSet = new Set(markets.map(normalizeMarket));
  const commoditySet = new Set(commodities.map(normalizeCommodity));
  const inSelection = record => (!markets.length || marketSet.has(record.marketKey)) && (!commodities.length || commoditySet.has(record.commodityKey));
  const gov = dataGovRecords.filter(inSelection);
  const bhav = mandiRecords.filter(inSelection);
  const rows = [];
  const usedGov = new Set();
  const usedBhav = new Set();

  for (let gi = 0; gi < gov.length; gi += 1) {
    if (usedGov.has(gi)) continue;
    const a = gov[gi];
    let bi = bhav.findIndex((b, index) => !usedBhav.has(index) && a.state.toLowerCase() === b.state.toLowerCase()
      && a.district.toLowerCase() === b.district.toLowerCase() && a.marketKey === b.marketKey
      && a.commodityKey === b.commodityKey && a.marketDate === b.marketDate
      && (!a.variety || !b.variety || a.variety.trim().toLowerCase() === b.variety.trim().toLowerCase())
      && (!a.grade || !b.grade || a.grade.trim().toLowerCase() === b.grade.trim().toLowerCase()));
    if (bi >= 0) {
      usedGov.add(gi); usedBhav.add(bi);
      const unitOk = comparable(a, bhav[bi]);
      rows.push(diffRecord(unitOk ? 'MATCHED' : 'UNIT_MISMATCH', a, bhav[bi], unitOk ? null : 'Price units are missing or incompatible.'));
      continue;
    }
    bi = bhav.findIndex((b, index) => !usedBhav.has(index) && a.state.toLowerCase() === b.state.toLowerCase()
      && a.district.toLowerCase() === b.district.toLowerCase() && a.marketKey === b.marketKey
      && a.commodityKey === b.commodityKey && a.marketDate !== b.marketDate);
    if (bi >= 0) {
      usedGov.add(gi); usedBhav.add(bi);
      rows.push(diffRecord('DATE_MISMATCH', a, bhav[bi], 'Same market and commodity, different market dates.'));
      continue;
    }
    bi = bhav.findIndex((b, index) => !usedBhav.has(index) && a.state.toLowerCase() === b.state.toLowerCase()
      && a.district.toLowerCase() === b.district.toLowerCase() && a.commodityKey === b.commodityKey
      && a.marketDate === b.marketDate && a.marketKey !== b.marketKey);
    if (bi >= 0) {
      usedGov.add(gi); usedBhav.add(bi);
      rows.push(diffRecord('MARKET_MISMATCH', a, bhav[bi], 'Same commodity and date, different markets; prices are not compared.'));
      continue;
    }
    usedGov.add(gi);
    rows.push(diffRecord('ONLY_DATA_GOV', a, null, 'No matching MandiBhavAajKa record for the same market/date/commodity/variety.'));
  }
  for (let bi = 0; bi < bhav.length; bi += 1) {
    if (!usedBhav.has(bi)) rows.push(diffRecord('ONLY_MANDIBHAV', null, bhav[bi], 'No matching data.gov.in record for the same market/date/commodity/variety.'));
  }
  return {
    rows,
    selectedCounts: { dataGov: gov.length, mandiBhav: bhav.length },
    recordsOutsideSelection: {
      dataGov: dataGovRecords.filter(record => !inSelection(record)),
      mandiBhav: mandiRecords.filter(record => !inSelection(record))
    },
    duplicates: { dataGov: duplicateCounts(dataGovRecords), mandiBhav: duplicateCounts(mandiRecords) }
  };
}

export async function fetchMandiBhavHistory(location, commodity, from, to, days) {
  if (!process.env.MANDI_API_KEY) throw new Error('MandiBhavAajKa key is missing.');
  const url = new URL('https://mandibhavaajka.com/api/v1/prices/history');
  url.search = new URLSearchParams({
    state: location.state, district: location.district, mandi: location.markets[0],
    commodity, from, to, days: String(days)
  });
  const { body } = await getJson(url, {
    headers: { accept: 'application/json', authorization: 'Bearer ' + process.env.MANDI_API_KEY }
  }, 'MandiBhavAajKa');
  if (!Array.isArray(body.data)) throw new Error('Unexpected history response from MandiBhavAajKa.');
  return body.data.map(raw => ({
    ...normalizeMandiBhav({ ...raw, marketDate: raw.date, location: raw.market }, body.meta?.retrievedAt),
    raw
  }));
}
