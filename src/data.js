// Translations and categories for display. Quotes and availability come from the API.
const labels = {
  tomato: ['टमाटर', 'Vegetable', 'tamatar'], potato: ['आलू', 'Vegetable', 'aloo'],
  onion: ['प्याज', 'Vegetable', 'pyaaz'], garlic: ['लहसुन', 'Vegetable'], ginger: ['अदरक', 'Vegetable'],
  cauliflower: ['फूलगोभी', 'Vegetable'], cabbage: ['पत्तागोभी', 'Vegetable'], brinjal: ['बैंगन', 'Vegetable'],
  okra: ['भिंडी', 'Vegetable'], carrot: ['गाजर', 'Vegetable'], capsicum: ['शिमला मिर्च', 'Vegetable'],
  'green chili': ['हरी मिर्च', 'Vegetable'], 'green peas': ['मटर', 'Vegetable'], cucumber: ['खीरा', 'Vegetable'],
  radish: ['मूली', 'Vegetable'], 'bottle gourd': ['लौकी', 'Vegetable'], spinach: ['पालक', 'Leafy'],
  'coriander leaves': ['धनिया', 'Leafy'], 'fenugreek leaves': ['मेथी', 'Leafy'], apple: ['सेब', 'Fruit'],
  banana: ['केला', 'Fruit'], mango: ['आम', 'Fruit'], orange: ['संतरा', 'Fruit'], grapes: ['अंगूर', 'Fruit'],
  pomegranate: ['अनार', 'Fruit'], papaya: ['पपीता', 'Fruit'], watermelon: ['तरबूज', 'Fruit'],
  pineapple: ['अनानास', 'Fruit'], guava: ['अमरूद', 'Fruit']
};

export const RANGES = [
  { key: '7D', days: 7 }, { key: '30D', days: 30 }, { key: '90D', days: 90 }, { key: '1Y', days: 365 },
];

export async function fetchPrices(path, signal) {
  const response = await fetch(path, { signal, headers: { Accept: 'application/json' } });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The local market API is unavailable.');
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || body.errors?.map(e => e.message).join(' · ') || 'Could not load market prices.');
  return body;
}

function number(value) {
  if (value == null || String(value).trim() === '') return null;
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

function quote(record) {
  const prices = record.normalizedPricesPerKg || record.prices;
  return {
    dateKey: record.marketDate, date: new Date(record.marketDate + 'T12:00:00'),
    low: number(prices.min), high: number(prices.max), modal: number(prices.modal),
  };
}

// Same commodity, market and price basis, whichever provider reported it.
function seriesKey(record) {
  return JSON.stringify([record.marketKey, record.commodityKey, record.currency,
    record.normalizedPricesPerKg ? 'kg' : record.originalUnit]);
}

const DAY = 86400000;

export function makeItems(records) {
  // One card per commodity/market/variety/grade: its most recent quote.
  const latest = new Map();
  for (const record of records) {
    const q = quote(record);
    if (!record.commodity || !record.marketDate || q.modal === null) continue;
    const key = JSON.stringify([seriesKey(record), record.variety, record.grade]);
    const prev = latest.get(key);
    if (!prev || record.marketDate > prev.record.marketDate
        || (record.marketDate === prev.record.marketDate && record.normalizedPricesPerKg && !prev.record.normalizedPricesPerKg)) {
      latest.set(key, { record, q });
    }
  }
  const all = [...latest.values()];
  // The board shows live prices: today's, or the newest reported dates when today's are not out yet.
  const newest = all.reduce((max, { record }) => (record.marketDate > max ? record.marketDate : max), '');
  const live = all.filter(({ record }) => record.freshness === 'CURRENT'
    || (new Date(newest) - new Date(record.marketDate)) / DAY <= 1);
  const items = [];
  for (const { record, q } of live) {
    const [translation, category, alias] = labels[record.commodityKey] || [];
    const perKg = Boolean(record.normalizedPricesPerKg);
    const prices = perKg ? record.normalizedPricesPerKg : record.prices;
    const variety = record.variety && !/^(other|not specified|-)$/i.test(record.variety.trim())
      && record.variety.trim().toLowerCase() !== record.commodity.trim().toLowerCase() ? record.variety : '';
    items.push({ id: JSON.stringify([seriesKey(record), record.variety, record.grade]), record,
      q: { ...q, low: number(prices.min), high: number(prices.max), modal: number(prices.modal) },
      en: record.commodity, hi: translation || record.hindiCommodityName || record.commodity,
      alias: alias || '', category: category || record.raw?.commodity?.category || 'Commodity',
      symbol: record.currency === 'INR' ? '₹' : record.currency || '', unit: perKg ? '/kg' : record.originalUnit || 'unit unreported',
      price: number(prices.modal), freshness: record.freshness, marketDate: record.marketDate,
      market: record.market, variety });
  }
  return items.sort((a, b) => a.en.localeCompare(b.en) || a.market.localeCompare(b.market));
}

export function observations(item, records, days) {
  const byDate = new Map();
  const key = seriesKey(item.record);
  const start = new Date(item.q.date);
  start.setDate(start.getDate() - days + 1);
  for (const record of records) {
    if (seriesKey(record) !== key || !record.marketDate) continue;
    const q = quote(record);
    if (q.modal === null || q.date < start || q.date > item.q.date) continue;
    const own = record.source === item.record.source;
    const previous = byDate.get(q.dateKey);
    // If providers disagree on a date, the card's own provider wins.
    if (!previous || own) byDate.set(q.dateKey, q);
  }
  if (Number.isFinite(item.q.date.getTime())) byDate.set(item.marketDate, item.q);
  return [...byDate.values()].filter(Boolean).sort((a, b) => a.date - b.date);
}

export function monthlyAverages(days) {
  const totals = new Map();
  for (const day of days) {
    const key = day.dateKey.slice(0, 7);
    const month = totals.get(key) || { date: day.date, count: 0, sum: 0 };
    month.sum += day.modal;
    month.count += 1;
    totals.set(key, month);
  }
  return Array.from(totals.values(), m => ({ date: m.date, avg: m.sum / m.count }));
}
