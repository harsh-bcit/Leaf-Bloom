import { gurgaonApi } from '../../mandi/server/api.mjs';

const allowedRoutes = new Set([
  '/api/gurgaon/catalog',
  '/api/gurgaon/orders',
  '/api/gurgaon/owner-references',
]);

export function retailerApi(req, res) {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (!allowedRoutes.has(pathname)) {
    res.writeHead(404, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    return res.end(JSON.stringify({ error: 'Unknown retailer route.' }));
  }
  return gurgaonApi(req, res);
}
