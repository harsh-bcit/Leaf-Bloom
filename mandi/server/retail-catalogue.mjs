import { loadDistrict } from './store.mjs';
import { preview } from './history.mjs';
import { marketIdentity } from './pricing.mjs';
import { indiaToday } from './utils.mjs';


export function resolveRetailProducts(
  rules,
  doc,
  rows,
  today = indiaToday(),
  masterProducts = [],
  governmentLinks = []
) {

  const refs = new Map();
  const masters = new Map(masterProducts.map(p => [p.product_key, p]));
  const links = new Map();
  for (const link of governmentLinks) {
    if (link.match_status !== 'linked') continue;
    if (!links.has(link.product_key)) links.set(link.product_key, new Set());
    links.get(link.product_key).add(link.government_key);
  }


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


    for (
      const [date, quintal]
      of entry.records || []
    ) {

      put(key, key, date, quintal);

    }

  }


  // Individual market, variety and grade references.

  for (const row of rows) {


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

    const master = masters.get(key);
    if (!master) return [];
    const ref = refs.get(rule.reference_id);


    // Resolve base price.

    const base = rule.price_source === 'manual'

      ? Number(rule.manual_cost_paise)

      : rule.price_source === 'government' &&
        ref && links.get(key)?.has(ref.key)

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

      commodity_name: master.product_name,
      commodity_group: master.category || 'Uncategorized',
      hindi_name: master.hindi_name,
      description: master.description,
      image_path: rule.image_path,
      unit: 'kg',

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


  async function readTable(table, select, order, filters = {}) {
    const rows = [];
    for (;;) {
      const params = new URLSearchParams({ select, order, ...filters, limit: '500', offset: String(rows.length) });
      const response = await fetch(url + '/rest/v1/' + table + '?' + params, {
        headers: { apikey: key, Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error('Catalogue query failed for ' + table);
      const page = await response.json();
      if (!Array.isArray(page)) throw new Error('Invalid catalogue response');
      if (!page.length) return rows;
      rows.push(...page);
    }
  }

  const rules = await readTable('retail_products',
    'commodity_key,is_active,price_source,reference_id,manual_cost_paise,markup_type,markup_value,image_path',
    'commodity_key.asc', { is_active: 'eq.true' });
  if (!rules.length) return [];

  const automatic = rules.some(rule => rule.price_source === 'government');
  const [masters, links, doc, rows] = await Promise.all([
    readTable('products', 'product_key,product_name,category,hindi_name,description', 'product_key.asc'),
    automatic ? readTable('product_government_links', 'product_key,government_key,match_status',
      'product_key.asc,government_key.asc', { match_status: 'eq.linked' }) : [],
    automatic ? loadDistrict() : { district: {} },
    automatic ? preview(true) : [],
  ]);
  return resolveRetailProducts(rules, doc, rows, indiaToday(), masters, links);
}
