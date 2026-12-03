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
  'mousambi(sweet lime)': ['मौसमी', 'Fruit'], kinnow: ['किन्नू', 'Fruit'], litchi: ['लीची', 'Fruit'],
  plum: ['आलूबुखारा', 'Fruit'], 'pear(marasebu)': ['नाशपाती', 'Fruit'], lemon: ['नींबू', 'Vegetable'],
  tinda: ['टिंडा', 'Vegetable'], 'cluster beans': ['ग्वार फली', 'Vegetable'], 'sponge gourd': ['नेनुआ', 'Vegetable'],
  'long melon(kakri)': ['ककड़ी', 'Vegetable'], 'ridgeguard(tori)': ['तोरई', 'Vegetable'], 'mango(raw-ripe)': ['आम (कच्चा/पका)', 'Vegetable']
};

// The board is district-level: one card per vegetable, showing its latest available Gurgaon district-average price.
export const RANGES = [{ key: '7D', days: 7 }, { key: '30D', days: 30 }, { key: '90D', days: 90 }, { key: '6M', days: 180 }];

export async function fetchPrices(path, signal) {
  const response = await fetch(path, { signal, headers: { Accept: 'application/json' } });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The local market API is unavailable.');
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load market prices.');
  return body;
}

const parseDay = (iso) => new Date(iso + 'T12:00:00');

// One item per vegetable. The price is the newest stored record; its date is kept for the graph but not shown on the board.
export function makeItems(commodities = []) {
  const items = [];
  for (const c of commodities) {
    const series = (c.series || []).filter(r => Number.isFinite(r.modal) && r.modal > 0 && r.date);
    if (!series.length) continue;
    const latest = series[series.length - 1];
    const prev = series.length > 1 ? series[series.length - 2] : null;
    const changePct = prev && prev.modal > 0 ? ((latest.modal - prev.modal) / prev.modal) * 100 : 0;
    const [translation, category, alias] = labels[c.key] || [];
    items.push({
      id: c.key, key: c.key, series, en: c.commodity, hi: translation || c.commodity, alias: alias || '',
      category: category || (c.group === 'Fruits' ? 'Fruit' : 'Vegetable'), symbol: '₹', unit: '/kg', price: latest.modal,
      changePct, latest, market: '', variety: '', source: latest.source, mandis: latest.mandis || null,
    });
  }
  return items.sort((a, b) => a.en.localeCompare(b.en));
}

// The last `days` calendar days of real records, counted back from the newest record. Missing dates stay missing.
export function observations(item, days) {
  const end = parseDay(item.latest.date);
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  const out = [];
  item.series.forEach((r, i) => {
    const date = parseDay(r.date);
    if (date < start || date > end) return;
    const prev = i > 0 ? item.series[i - 1].modal : null;
    out.push({ date, dateKey: r.date, modal: r.modal, low: null, high: null, arrival: r.arrival,
      change: prev === null ? null : r.modal - prev });
  });
  return out;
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
