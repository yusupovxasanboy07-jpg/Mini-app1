// Local test server: serves the Mini App and runs api/*.js like Vercel does.
// Usage: BOT_TOKEN=test ADMIN_CHAT_ID=1 TG_DRY_RUN=print node scripts/dev.mjs [port]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
const port = Number(process.argv[2] || 3000);

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const name = url.pathname.slice(5).replace(/[^\w-]/g, '');
    let raw = ''; for await (const c of req) raw += c;
    const r = Object.assign(req, { query: Object.fromEntries(url.searchParams), body: raw ? JSON.parse(raw) : {} });
    const s = Object.assign(res, {
      status(c) { res.statusCode = c; return s; },
      json(o) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); return s; },
      send(b) { res.end(b); return s; },
      redirect(c, l) { res.statusCode = c; res.setHeader('Location', l); res.end(); return s; },
    });
    try { const mod = await import(path.join(root, 'api', name + '.js')); await mod.default(r, s); }
    catch (e) { console.error(e); if (!res.writableEnded) { res.statusCode = 500; res.end('error'); } }
    return;
  }
  let f = path.join(root, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!f.startsWith(root)) { res.statusCode = 403; return res.end(); }
  try { if ((await stat(f)).isDirectory()) f = path.join(f, 'index.html'); res.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream'); res.end(await readFile(f)); }
  catch { res.statusCode = 404; res.end('not found'); }
}).listen(port, () => console.log(`demo-shop: http://localhost:${port}`));
