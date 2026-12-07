export function calculatePrice(base, markup) {
  return Number(
    (base * (1 + markup / 100)).toFixed(2)
  );
}

export function pricedRecord(base, role, settings) {
  if (role === 'guest') {
    return { modal: base };
  }

  const merchantPrice = calculatePrice(
    base,
    settings.merchantMarkup
  );

  const consumerPrice = calculatePrice(
    base,
    settings.consumerMarkup
  );

  if (role === 'owner') {
    return {
      modal: base,
      governmentPrice: base,
      merchantPrice,
      consumerPrice,
    };
  }

  return {
    modal: role === 'merchant'
      ? merchantPrice
      : consumerPrice,
  };
}

export function marketIdentity(row) {
  return JSON.stringify([
    row.commodity_key,
    row.market_name,
    row.variety || '',
    row.grade || '',
  ]);
}

// Prefer the newest reported date.
// Prefer Gurgaon APMC when dates are equal.
export function selectMarketSeries(rows) {
  if (!rows.length) return [];

  const priority = row =>
    row.market_name.trim().toLowerCase() ===
    'gurgaon apmc' ? 0 : 1;

  const ordered = [...rows].sort((a, b) =>
    b.price_date.localeCompare(a.price_date) ||
    priority(a) - priority(b) ||
    marketIdentity(a).localeCompare(marketIdentity(b))
  );

  const identity = marketIdentity(ordered[0]);

  return rows
    .filter(row => marketIdentity(row) === identity)
    .sort((a, b) =>
      a.price_date.localeCompare(b.price_date)
    );
}

export function groupMarketSeries(rows) {
  const groups = new Map();
  for (const row of rows) {
    const key = marketIdentity(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return [...groups.entries()].map(([id, records]) => ({
    id,
    records: records.sort((a, b) => a.price_date.localeCompare(b.price_date)),
  }));
}
