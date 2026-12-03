// Hindi translations and optional search aliases. Quotes and availability come from the API.
const labels = {
  tomato: ['टमाटर', 'tamatar'], potato: ['आलू', 'aloo'],
  onion: ['प्याज', 'pyaaz'], garlic: ['लहसुन'], ginger: ['अदरक'],
  cauliflower: ['फूलगोभी'], cabbage: ['पत्तागोभी'], brinjal: ['बैंगन'],
  okra: ['भिंडी'], carrot: ['गाजर'], capsicum: ['शिमला मिर्च'],
  'green chili': ['हरी मिर्च'], 'green peas': ['मटर'], cucumber: ['खीरा'],
  radish: ['मूली'], 'bottle gourd': ['लौकी'], spinach: ['पालक'],
  'coriander leaves': ['धनिया'], 'fenugreek leaves': ['मेथी'], apple: ['सेब'],
  banana: ['केला'], mango: ['आम'], orange: ['संतरा'], grapes: ['अंगूर'],
  pomegranate: ['अनार'], papaya: ['पपीता'], watermelon: ['तरबूज'],
  pineapple: ['अनानास'], guava: ['अमरूद'], 'bitter gourd': ['करेला'],
  pumpkin: ['कद्दू'], 'chikoos(sapota)': ['चीकू'], 'karbuja(musk melon)': ['खरबूजा'],
  'mousambi(sweet lime)': ['मौसमी'], kinnow: ['किन्नू'], litchi: ['लीची'],
  plum: ['आलूबुखारा'], 'pear(marasebu)': ['नाशपाती'], lemon: ['नींबू'],
  tinda: ['टिंडा'], 'cluster beans': ['ग्वार फली'], 'sponge gourd': ['नेनुआ'],
  'long melon(kakri)': ['ककड़ी'], 'ridgeguard(tori)': ['तोरई'], 'mango(raw-ripe)': ['आम (कच्चा/पका)']
};

// The board is district-level: one card per vegetable, showing its latest available Gurgaon district-average price.
export const RANGES = [{ key: '7D', days: 7 }, { key: '30D', days: 30 }, { key: '90D', days: 90 }, { key: '6M', days: 180 }];

export async function fetchPrices(path, signal, accessToken) {
  const headers = { Accept: 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const response = await fetch(path, { signal, headers, cache: 'no-store' });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The market API is unavailable.');
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load market prices.');
  return body;
}

const parseDay = (iso) => new Date(iso + 'T12:00:00');

// One item per vegetable. The price is the newest stored record; its date is kept for the graph but not shown on the board.
export function makeItems(commodities = []) {
  const items = [];

  const validSeries = records =>
    (records || [])
      .filter(r =>
        Number.isFinite(r.modal) &&
        r.modal > 0 &&
        r.date
      )
      .sort((a, b) => a.date.localeCompare(b.date));

  for (const c of commodities) {
    const districtSeries = validSeries(c.series);
    const liveSeries = validSeries(c.liveSeries);

    const districtLatest =
      districtSeries[districtSeries.length - 1];

    const liveLatest =
      liveSeries[liveSeries.length - 1];

    // Use the latest available reported price.
    const useLive = Boolean(
      liveLatest &&
      (
        !districtLatest ||
        liveLatest.date >= districtLatest.date
      )
    );

    const series = useLive
      ? liveSeries
      : districtSeries;

    if (!series.length) continue;

    const latest = series[series.length - 1];

    const prev = series.length > 1
      ? series[series.length - 2]
      : null;

    const changePct = prev && prev.modal > 0
      ? ((latest.modal - prev.modal) / prev.modal) * 100
      : null;

    const [translation, alias] = labels[c.key] || [];

    items.push({
      id: c.key,
      key: c.key,

      series,
      districtSeries,
      liveSeries,

      en: c.commodity,
      hi: translation || c.commodity,
      alias: alias || '',

      category: c.group?.trim() || 'Uncategorized',

      symbol: '₹',
      unit: '/kg',

      price: latest.modal,
      changePct,
      latest,

      market: latest.market || 'Gurgaon District',
      variety: latest.variety || '',
      grade: latest.grade || '',
      source: latest.source,
    });
  }

  return items.sort((a, b) =>
    a.en.localeCompare(b.en)
  );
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
    out.push({ date, dateKey: r.date, modal: r.modal, low: null, high: null,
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
