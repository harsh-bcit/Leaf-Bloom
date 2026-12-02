import { gurgaonApi } from './gurgaon-api.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.join(root, 'dist');
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon', '.json': 'application/json', '.ttf': 'font/ttf', '.woff2': 'font/woff2'
};
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '0.0.0.0';

async function loadEnv() {
  try {
    const env = await readFile(path.join(root, '.env'), 'utf8');
    for (const line of env.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  } catch {}
}

await loadEnv();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/api/gurgaon' || url.pathname.startsWith('/api/gurgaon/')) {
    return gurgaonApi(req, res);
  }
  const requested = url.pathname === '/' || url.pathname === '/live' || url.pathname === '/live/' ? '/index.html' : url.pathname;
  let pathname;
  try { pathname = decodeURIComponent(requested); } catch { res.writeHead(400); res.end(); return; }
  const safePath = path.resolve(webRoot, `.${pathname}`);
  if (!safePath.startsWith(webRoot + path.sep)) {
    res.writeHead(404); res.end('Not found'); return;
  }
  try {
    const data = await readFile(safePath);
    const type = types[path.extname(safePath)] || 'application/octet-stream';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Not found');
  }
});

server.listen(port, host, () => console.log(`Leaf & Bloom running on ${host}:${port}`));
