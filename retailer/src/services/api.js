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

export const RANGES = [{ key: '7D', days: 7 }, { key: '30D', days: 30 }, { key: '90D', days: 90 }, { key: '6M', days: 180 }];

export async function fetchPrices(path, signal, accessToken) {
  const headers = { Accept: 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const response = await fetch(path, { signal, headers, cache: 'no-store' });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The store is temporarily unavailable.');
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load available products.');
  return body;
}

const parseDay = (iso) => new Date(iso + 'T12:00:00');

export function makeItems(products = []) {

  return products

    .filter(p =>
      typeof p.id === 'string' &&
      typeof p.key === 'string' &&
      typeof p.name === 'string' &&
      Number.isSafeInteger(p.price_paise) &&
      p.price_paise > 0
    )

    .map(p => {

      const [translation, alias] =
        labels[p.key] || [];

      return {

        id: p.id,

        key: p.key,

        en: p.name,

        hi: p.hindi_name || translation || p.name,
        description: p.description,
        imagePath: p.image_path,

        alias: alias || '',

        category:
          p.category || 'Uncategorized',

        symbol: '₹',

        unit: '/kg',

        price: p.price_paise / 100

      };

    })

    .sort(
      (a, b) => a.en.localeCompare(b.en)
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
