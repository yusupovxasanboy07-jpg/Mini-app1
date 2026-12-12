// Data store. Production: Upstash Redis (Vercel Marketplace → Upstash → "Connect"),
// which provides KV_REST_API_URL / KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL / _TOKEN).
// Without them an in-memory store is used (local development / demo only — data is lost on restart).
import { readFileSync } from 'node:fs';
import { DEFAULT_RATE } from '../../assets/config.js';

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
export const hasDb = () => !!(URL_ && TOKEN);

const mem = (globalThis.__demoShopMem ||= new Map());
async function cmd(...args) {
  if (!hasDb()) return memCmd(args);
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const d = await r.json().catch(() => ({}));
  if (d.error) throw new Error('redis: ' + d.error);
  return d.result;
}
function memCmd([op, key, ...rest]) {
  switch (op) {
    case 'GET': return mem.has(key) ? mem.get(key) : null;
    case 'SET': mem.set(key, rest[0]); if (rest[1] === 'EX') setTimeout(() => mem.delete(key), rest[2] * 1000).unref?.(); return 'OK';
    case 'DEL': return mem.delete(key) ? 1 : 0;
    case 'INCR': { const v = Number(mem.get(key) || 0) + 1; mem.set(key, String(v)); return v; }
    case 'LPUSH': { const l = mem.get(key) || []; l.unshift(...rest); mem.set(key, l); return l.length; }
    case 'LRANGE': { const l = mem.get(key) || []; const e = rest[1] < 0 ? l.length + rest[1] + 1 : rest[1] + 1; return l.slice(rest[0], e); }
    default: throw new Error('mem: unsupported ' + op);
  }
}
const getJSON = async (k, def) => { const v = await cmd('GET', k); return v == null ? def : JSON.parse(v); };
const setJSON = (k, v, ttl) => (ttl ? cmd('SET', k, JSON.stringify(v), 'EX', ttl) : cmd('SET', k, JSON.stringify(v)));

// ---------- products (one JSON list; fine for a few hundred items) ----------
export async function getProducts() {
  let list = await getJSON('products', null);
  if (list == null) {
    // first run: start with the demo catalogue
    list = JSON.parse(readFileSync(new URL('../../seed/products.json', import.meta.url), 'utf8'));
    await setJSON('products', list);
  }
  return list;
}
export const saveProducts = (list) => setJSON('products', list);
export async function upsertProduct(p) {
  const list = await getProducts();
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p; else list.unshift(p);
  await saveProducts(list);
  return p;
}
export async function removeProduct(id) {
  const list = await getProducts();
  await saveProducts(list.filter((x) => x.id !== id));
}

// ---------- settings ----------
export async function getRate() { return Number(await cmd('GET', 'rate')) || DEFAULT_RATE; }
export const setRate = (r) => cmd('SET', 'rate', String(r));

// ---------- orders ----------
export async function newOrderId() { return 1000 + Number(await cmd('INCR', 'order_seq')); }
export const saveOrder = (o) => setJSON(`order:${o.id}`, o);
export const getOrder = (id) => getJSON(`order:${id}`, null);
export async function addOrderIndex(o) {
  await cmd('LPUSH', `user_orders:${o.user.id}`, String(o.id));
  await cmd('LPUSH', 'orders', String(o.id));
}
export async function userOrders(uid, limit = 20) {
  const ids = (await cmd('LRANGE', `user_orders:${uid}`, 0, limit - 1)) || [];
  return (await Promise.all(ids.map(getOrder))).filter(Boolean);
}
export async function recentOrders(limit = 10) {
  const ids = (await cmd('LRANGE', 'orders', 0, limit - 1)) || [];
  return (await Promise.all(ids.map(getOrder))).filter(Boolean);
}

// ---------- admin conversation state (adding a product step by step) ----------
export const getDraft = (chat) => getJSON(`draft:${chat}`, null);
export const setDraft = (chat, d) => setJSON(`draft:${chat}`, d, 24 * 3600);
export const clearDraft = (chat) => cmd('DEL', `draft:${chat}`);

// photos of the product being added (a list, so photos sent as an album don't overwrite each other)
export const addDraftImg = (chat, fileId) => cmd('LPUSH', `draftimg:${chat}`, fileId);
export async function getDraftImgs(chat) { return ((await cmd('LRANGE', `draftimg:${chat}`, 0, -1)) || []).reverse(); }
export const clearDraftImgs = (chat) => cmd('DEL', `draftimg:${chat}`);
