import { createHash } from 'node:crypto';

const MAX_QTY = 100;
const MAX_PRODUCTS = 200;

const DELIVERY_PAISE = 4000;
const FREE_DELIVERY_ABOVE_PAISE = 50000;
const PACKING_PAISE = 1000;

function fail(message, status = 400, code = 'INVALID_ORDER') {
  throw Object.assign(new Error(message), {
    status,
    code,
  });
}

async function readBody(req) {
  let body = req.body;

  if (body === undefined) {
    const chunks = [];
    let size = 0;

    for await (const chunk of req) {
      const buffer = Buffer.from(chunk);
      size += buffer.length;

      if (size > 128000) {
        fail('Request too large.', 413);
      }

      chunks.push(buffer);
    }

    body = Buffer.concat(chunks).toString('utf8');
  }

  if (Buffer.isBuffer(body)) {
    body = body.toString('utf8');
  }

  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      fail('Invalid JSON.');
    }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    fail('Invalid request.');
  }

  if (Buffer.byteLength(JSON.stringify(body)) > 128000) {
    fail('Request too large.', 413);
  }

  return body;
}

async function database(path, options = {}) {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error('Database configuration missing');
  }

  const response = await fetch(
    `${url}/rest/v1/${path}`,
    {
      ...options,
      headers: {
        apikey: key,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(20000),
    }
  );

  if (!response.ok) {
    throw new Error(`Order database request failed (${response.status})`);
  }

  return response.json();
}

function validateAddress(input) {
  const limits = {
    name: 100,
    phone: 10,
    line1: 200,
    line2: 200,
    city: 80,
    district: 80,
    state: 60,
    pincode: 6,
  };

  const address = {};

  for (const [field, max] of Object.entries(limits)) {
    const value = input?.[field];

    if (typeof value !== 'string' || value.length > max) {
      fail(`Invalid ${field}.`);
    }

    address[field] = value.trim();

    if (field !== 'line2' && !address[field]) {
      fail(`${field} is required.`);
    }
  }

  if (
    !/^[6-9]\d{9}$/.test(address.phone) ||
    !/^[1-9]\d{5}$/.test(address.pincode) ||
    address.line1.length < 3
  ) {
    fail('Invalid delivery address or phone number.');
  }

  return address;
}

// Same product selection rules as frontend makeItems().
function buildCatalogue(commodities) {
  const result = new Map();

  const today = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());

  function latest(records) {
    return [...(records || [])]
      .filter(r =>
        Number.isFinite(r.modal) &&
        r.modal > 0 &&
        r.date &&
        r.date <= today
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .at(-1);
  }

  for (const c of commodities) {
    let latestMarketDate = '';

    function add(id, row) {
      result.set(id, {
        product_id: id,
        commodity_key: c.key,
        commodity_name: c.commodity,
        commodity_group: c.group?.trim() || 'Uncategorized',
        market_name: row.market || 'Gurgaon District',
        variety: row.variety || null,
        grade: row.grade || null,
        unit_price_paise: Math.round(row.modal * 100),
      });
    }

    for (const group of c.marketSeries || []) {
      const row = latest(group.series);

      if (!row) continue;

      add(`market:${group.id}`, row);

      if (row.date > latestMarketDate) {
        latestMarketDate = row.date;
      }
    }

    const district = latest(c.series);

    if (district && district.date > latestMarketDate) {
      add(c.key, district);
    }
  }

  return result;
}

export async function placeRetailOrder(
  req,
  identity,
  loadConsumerPrices
) {
  if (identity.role !== 'consumer' || !identity.userId) {
    fail('Consumer access required.', 403);
  }

  const body = await readBody(req);

  const requestId = body.request_id;

  if (
    typeof requestId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
      .test(requestId)
  ) {
    fail('Invalid request ID.');
  }

  const address = validateAddress(body.address);

  if (
    !Array.isArray(body.items) ||
    body.items.length === 0 ||
    body.items.length > MAX_PRODUCTS
  ) {
    fail('Invalid cart.');
  }

  if (!Number.isSafeInteger(body.expected_total_paise)) {
    fail('Invalid expected total.');
  }

  const seen = new Set();

  const requested = body.items.map(line => {
    if (
      !line ||
      typeof line.id !== 'string' ||
      !line.id ||
      line.id.length > 1000 ||
      seen.has(line.id) ||
      !Number.isInteger(line.qty) ||
      line.qty < 1 ||
      line.qty > MAX_QTY ||
      !Number.isSafeInteger(line.quoted_unit_paise) ||
      line.quoted_unit_paise <= 0
    ) {
      fail('Invalid product or quantity.');
    }

    seen.add(line.id);

    return {
      id: line.id,
      qty: line.qty,
      quoted_unit_paise: line.quoted_unit_paise,
    };
  }).sort((a, b) => a.id.localeCompare(b.id));

  const hash = createHash('sha256')
    .update(JSON.stringify({
      address,
      requested,
      total: body.expected_total_paise,
    }))
    .digest('hex');

  // Recover previous successful submission on retry.
  const params = new URLSearchParams({
    select: 'id,request_hash,total_paise,status',
    consumer_id: `eq.${identity.userId}`,
    request_id: `eq.${requestId}`,
    limit: '1',
  });

  const existing = await database(
    `retail_orders?${params}`
  );

  if (existing.length) {
    const order = existing[0];

    if (order.request_hash !== hash) {
      fail('Order request conflict.', 409, 'REQUEST_CONFLICT');
    }

    return {
      success: true,
      orderId: order.id,
      totalPaise: Number(order.total_paise),
      status: order.status,
    };
  }

  // Always reload real consumer prices from Supabase.
  const commodities = await loadConsumerPrices();
  const catalogue = buildCatalogue(commodities);

  const items = requested.map(line => {
    const product = catalogue.get(line.id);

    if (
      !product ||
      product.unit_price_paise !== line.quoted_unit_paise
    ) {
      fail(
        'Products or prices have changed. Please review your cart.',
        409,
        'PRICE_CHANGED'
      );
    }

    return {
      ...product,
      quantity_kg: line.qty,
      line_total_paise:
        product.unit_price_paise * line.qty,
    };
  });

  const subtotal = items.reduce(
    (sum, item) => sum + item.line_total_paise,
    0
  );

  // Preserve current prototype tax configuration.
  const gst = 0;

  const delivery =
    subtotal >= FREE_DELIVERY_ABOVE_PAISE
      ? 0
      : DELIVERY_PAISE;

  const packing = PACKING_PAISE;

  const total = subtotal + gst + delivery + packing;

  if (
    !Number.isSafeInteger(total) ||
    total !== body.expected_total_paise
  ) {
    fail(
      'Bill has changed. Please review your cart.',
      409,
      'PRICE_CHANGED'
    );
  }

  const orderId = await database(
    'rpc/create_retail_order',
    {
      method: 'POST',
      body: JSON.stringify({
        p_order: {
          consumer_id: identity.userId,
          request_id: requestId,
          request_hash: hash,
          delivery_address: address,
          subtotal_paise: subtotal,
          gst_paise: gst,
          delivery_paise: delivery,
          packing_paise: packing,
          total_paise: total,
        },
        p_items: items,
      }),
    }
  );

  return {
    success: true,
    orderId,
    totalPaise: total,
    status: 'pending',
  };
}
