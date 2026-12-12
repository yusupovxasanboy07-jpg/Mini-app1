// Botni Mini App'ga ulaydi: webhook, menyu tugmasi, buyruqlar va tavsif.
// Ishlatish: BOT_TOKEN=... APP_URL=https://<loyiha>.vercel.app node scripts/setup-bot.mjs
import crypto from 'node:crypto';
import { SHOP } from '../assets/config.js';

const TOKEN = process.env.BOT_TOKEN;
const URL_ = (process.env.APP_URL || '').replace(/\/$/, '');
if (!TOKEN || !URL_) { console.error('BOT_TOKEN va APP_URL kerak'); process.exit(1); }

const secret = crypto.createHash('sha256').update('webhook:' + TOKEN).digest('hex').slice(0, 48);
const call = async (m, p) => {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
  const d = await r.json();
  console.log(m.padEnd(24), d.ok ? 'OK' : 'XATO: ' + d.description);
  return d;
};

await call('setWebhook', { url: `${URL_}/api/bot`, secret_token: secret, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Dökon', web_app: { url: URL_ } } });
await call('setMyCommands', { commands: [{ command: 'start', description: 'Dökonni oçiş' }] });
await call('setMyCommands', { language_code: 'ru', commands: [{ command: 'start', description: 'Открыть магазин' }] });
await call('setMyShortDescription', { short_description: `${SHOP.name} — tayyor va zakazga kiyimlar. Kargo bilan narx avtomatik hisoblanadi.` });
await call('setMyShortDescription', { language_code: 'ru', short_description: `${SHOP.name} — одежда в наличии и под заказ. Цена с карго считается автоматически.` });
await call('setMyDescription', { description: `🛍 ${SHOP.name}\n\n✅ Tayyor kiyimlar — 1–3 kunda yetkazamiz\n📦 Zakazga — kargo bilan narx darhol körinadi\n🚚 Özbekiston böylab yetkazib beriş\n\n«Start» tugmasini bosing!` });
await call('setMyDescription', { language_code: 'ru', description: `🛍 ${SHOP.name}\n\n✅ В наличии — доставка за 1–3 дня\n📦 Под заказ — цена с карго сразу\n🚚 Доставка по всему Узбекистану\n\nНажмите «Старт»!` });
