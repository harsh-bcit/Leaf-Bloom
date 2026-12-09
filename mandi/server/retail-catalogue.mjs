import { loadDistrict } from './store.mjs';
import { preview } from './history.mjs';
import { marketIdentity } from './pricing.mjs';
import { indiaToday } from './utils.mjs';


export function resolveRetailProducts(
  rules,
  doc,
  rows,
  today = indiaToday()
) {

  const refs = new Map();
  const groups = new Map();


  // Store latest valid government reference.

  function put(id, key, date, quintal) {

    // Rs/quintal numerically equals paise/kg.
    const paise = Math.round(Number(quintal));

    if (
      !date ||
      date > today ||
      !Number.isSafeInteger(paise) ||
      paise <= 0
    ) return;

    if (
      !refs.has(id) ||
      refs.get(id).date < date
    ) {

      refs.set(id, {
        key,
        date,
        paise
      });

    }

  }


  // District-level government references.

  for (
    const [key, entry]
    of Object.entries(doc.district || {})
  ) {

    if (entry.group) {
      groups.set(key, entry.group);
    }

    for (
      const [date, quintal]
      of entry.records || []
    ) {

      put(key, key, date, quintal);

    }

  }


  // Individual market, variety and grade references.

  for (const row of rows) {

    if (
      !groups.has(row.commodity_key) &&
      row.commodity_group
    ) {

      groups.set(
        row.commodity_key,
        row.commodity_group
      );

    }

    put(
      'market:' + marketIdentity(row),
      row.commodity_key,
      row.price_date,
      row.modal_quintal
    );

  }


  // Generate one retail product per commodity.

  return rules.flatMap(rule => {

    if (!rule.is_active) return [];

    const key = rule.commodity_key;

    const ref = refs.get(rule.reference_id);


    // Resolve base price.

    const base = rule.price_source === 'manual'

      ? Number(rule.manual_cost_paise)

      : rule.price_source === 'government' &&
        ref?.key === key

        ? ref.paise
        : null;


    const markup = Number(rule.markup_value);


    // Reject invalid product configurations.

    if (
      !Number.isSafeInteger(base) ||
      base <= 0 ||
      !Number.isFinite(markup) ||
      markup < 0
    ) return [];

    if (
      !['percent', 'amount']
        .includes(rule.markup_type)
    ) return [];


    // Calculate markup in paise.

    const extra = rule.markup_type === 'percent'

      ? Math.round(
          base * Math.round(markup * 100) / 10000
        )

      : Math.round(markup * 100);


    const price = base + extra;


    if (
      !Number.isSafeInteger(price) ||
      price <= 0
    ) return [];


    return [{

      product_id: 'retail:' + key,

      commodity_key: key,

      commodity_name: rule.product_name,

      commodity_group:
        groups.get(key) || 'Uncategorized',

      market_name: 'Farm Store',

      variety: null,

      grade: null,

      unit_price_paise: price

    }];

  });

}


// ============================================
// LOAD ACTIVE RETAIL PRODUCTS FROM SUPABASE
// ============================================

export async function loadRetailCatalogue() {

  const url =
    process.env.SUPABASE_URL?.replace(/\/+$/, '');

  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY;


  if (!url || !key) {

    throw new Error(
      'Supabase configuration missing'
    );

  }


  const rules = [];


  for (;;) {

    const params = new URLSearchParams({

      select: [
        'commodity_key',
        'product_name',
        'is_active',
        'price_source',
        'reference_id',
        'manual_cost_paise',
        'markup_type',
        'markup_value'
      ].join(','),

      is_active: 'eq.true',

      order: 'commodity_key.asc',

      limit: '500',

      offset: String(rules.length)

    });


    const res = await fetch(

      `${url}/rest/v1/retail_products?${params}`,

      {

        headers: {
          apikey: key,
          Accept: 'application/json'
        },

        cache: 'no-store',

        signal: AbortSignal.timeout(15000)

      }

    );


    if (!res.ok) {

      throw new Error(
        'Retail products query failed'
      );

    }


    const page = await res.json();


    if (!Array.isArray(page)) {

      throw new Error(
        'Invalid retail products response'
      );

    }


    if (!page.length) break;


    rules.push(...page);

  }


  if (!rules.length) return [];


  const [doc, rows] = await Promise.all([

    loadDistrict(),

    preview(true)

  ]);


  return resolveRetailProducts(
    rules,
    doc,
    rows
  );

}