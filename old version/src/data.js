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
  pineapple: ['अनानास', 'Fruit'], guava: ['अमरूद', 'Fruit'], 'bitter gourd': ['करेला', 'Vegetable'],
  pumpkin: ['कद्दू', 'Vegetable'], 'chikoos(sapota)': ['चीकू', 'Fruit'], 'karbuja(musk melon)': ['खरबूजा', 'Fruit'],
  'mousambi(sweet lime)': ['मौसमी', 'Fruit']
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
    low: number(prices.min), high: number(prices.max), modal: number(prices.modal), archive: Boolean(record.archive),
  };
}

// Same commodity, market and price basis, whichever provider reported it.
function seriesKey(record) {
  const district = String(record.district || '').trim().toLowerCase().replace('gurugram', 'gurgaon');
  return JSON.stringify([district, record.marketKey, record.commodityKey, record.currency,
    record.normalizedPricesPerKg ? 'kg' : record.originalUnit]);
}

export function indiaToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export const LIVE = 'Live';
export const LAST_AVAILABLE = 'Last Available';

// One card per commodity and mandi, never mixing mandis or commodities.
//  Live            - a live-provider record dated today for that commodity and mandi.
//  Last Available  - otherwise, the most recent record we hold for that same commodity and mandi
//                    (live feed first, archive otherwise), shown with its real date.
export function makeItems(records, today = indiaToday()) {
  const series = new Map();
  for (const record of records) {
    const q = quote(record);
    if (!record.commodity || !record.marketDate || record.marketDate > today || q.modal === null) continue;
    const key = seriesKey(record);
    if (!series.has(key)) series.set(key, []);
    series.get(key).push({ record, q });
  }
  const items = [];
  for (const [key, group] of series) {
    const todays = group.filter(({ record }) => !record.archive && record.marketDate === today);
    let chosen = todays;
    if (!chosen.length) {
      const newest = group.reduce((max, { record }) => (record.marketDate > max ? record.marketDate : max), '');
      const onNewest = group.filter(({ record }) => record.marketDate === newest);
      const fromFeed = onNewest.filter(({ record }) => !record.archive);
      chosen = fromFeed.length ? fromFeed : onNewest;
    }
    const status = todays.length ? LIVE : LAST_AVAILABLE;
    const byVariety = new Map();
    for (const entry of chosen) {
      const vKey = JSON.stringify([entry.record.variety, entry.record.grade]);
      const prev = byVariety.get(vKey);
      if (!prev || (entry.record.normalizedPricesPerKg && !prev.record.normalizedPricesPerKg)) byVariety.set(vKey, entry);
    }
    for (const [vKey, { record, q }] of byVariety) {
      const [translation, category, alias] = labels[record.commodityKey] || [];
      const perKg = Boolean(record.normalizedPricesPerKg);
      const prices = perKg ? record.normalizedPricesPerKg : record.prices;
      const variety = record.variety && !/^(other|not specified|-)$/i.test(record.variety.trim())
        && !record.commodity.trim().toLowerCase().includes(record.variety.trim().toLowerCase()) ? record.variety : '';
      items.push({ id: JSON.stringify([key, vKey]), record,
        q: { ...q, low: number(prices.min), high: number(prices.max), modal: number(prices.modal) },
        en: record.commodity, hi: translation || record.hindiCommodityName || record.commodity,
        alias: alias || '', category: category || record.raw?.commodity?.category || 'Commodity',
        symbol: record.currency === 'INR' ? '₹' : record.currency || '', unit: perKg ? '/kg' : record.originalUnit || 'unit unreported',
        price: number(prices.modal), status, isLive: status === LIVE,
        freshness: status === LIVE ? 'CURRENT' : 'HISTORICAL', marketDate: record.marketDate,
        market: record.market, variety });
    }
  }
  return items.sort((a, b) => (b.isLive - a.isLive) || a.en.localeCompare(b.en) || a.market.localeCompare(b.market));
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
