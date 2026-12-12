import crypto from 'node:crypto';

export const BOT_TOKEN = () => process.env.BOT_TOKEN || '';

/** Telegram Bot API call */
export async function tg(method, payload) {
  // local testing: TG_DRY_RUN=1 prints calls instead of sending them
  if (process.env.TG_DRY_RUN) {
    (globalThis.__tgLog ||= []).push({ method, payload });
    if (process.env.TG_DRY_RUN === 'print') console.log('[tg]', method, JSON.stringify(payload).slice(0, 300));
    return method === 'getFile' ? { file_path: 'photos/demo.jpg' } : { message_id: Date.now() % 1e6 };
  }
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN()}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await r.json().catch(() => ({ ok: false }));
  if (!data.ok) throw new Error(`${method}: ${data.description || r.status}`);
  return data.result;
}

/** Escapes text for parse_mode=HTML */
export const esc = (s) =>
  String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/**
 * Verifies Telegram Mini App initData (HMAC-SHA256).
 * Returns the parsed user object, or null if the data is invalid/expired.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function verifyInitData(initData, maxAgeSec = 24 * 3600) {
  if (!initData || typeof initData !== 'string') return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  params.delete('hash');
  const dataCheck = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN()).digest();
  const calc = crypto.createHmac('sha256', secret).update(dataCheck).digest('hex');
  const a = Buffer.from(calc, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const authDate = Number(params.get('auth_date') || 0);
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null;
  try {
    return JSON.parse(params.get('user') || 'null');
  } catch {
    return null;
  }
}

/** Secret used to authenticate webhook calls coming from Telegram */
export const webhookSecret = () =>
  crypto.createHash('sha256').update('webhook:' + BOT_TOKEN()).digest('hex').slice(0, 48);

/** Public URL of this deployment */
export function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `https://${host}`;
}

/** List of admin chat IDs (ADMIN_CHAT_ID, comma separated) */
export const admins = () => (process.env.ADMIN_CHAT_ID || '').split(',').map((s) => s.trim()).filter(Boolean);
export const isAdmin = (id) => admins().includes(String(id));

/** Sends the same message to every admin; resolves to the list of [chat_id, message_id] that worked */
export async function notifyAdmins(payload) {
  const res = await Promise.allSettled(admins().map((chat_id) => tg('sendMessage', { chat_id, ...payload }).then((m) => [chat_id, m.message_id])));
  res.forEach((r) => r.status === 'rejected' && console.error('admin notify failed', r.reason));
  return res.filter((r) => r.status === 'fulfilled').map((r) => r.value);
}

/** Parses a JSON body regardless of how the platform delivered it */
export const body = (req) => (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {});
