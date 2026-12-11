// Botni Mini App'ga ulaydi: webhook, menyu tugmasi, buyruqlar va tavsif.
// Ishlatish: BOT_TOKEN=... APP_URL=https://suvoq-pro.vercel.app node scripts/setup-bot.mjs
import crypto from 'node:crypto';

const TOKEN = process.env.BOT_TOKEN;
const URL_ = (process.env.APP_URL || '').replace(/\/$/, '');
if (!TOKEN || !URL_) { console.error('BOT_TOKEN va APP_URL kerak'); process.exit(1); }

const secret = crypto.createHash('sha256').update('webhook:' + TOKEN).digest('hex').slice(0, 48);
const call = async (m, p) => {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${m}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p),
  });
  const d = await r.json();
  console.log(m.padEnd(24), d.ok ? 'OK' : 'XATO: ' + d.description);
  return d;
};

await call('setWebhook', { url: `${URL_}/api/bot`, secret_token: secret, allowed_updates: ['message'], drop_pending_updates: true });
await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Usta chaqirish', web_app: { url: URL_ } } });
await call('setMyCommands', { commands: [{ command: 'start', description: 'Usta chaqirish / ariza qoldirish' }] });
await call('setMyCommands', { language_code: 'ru', commands: [{ command: 'start', description: 'Вызвать мастера / оставить заявку' }] });
await call('setMyShortDescription', { short_description: "Professional suvoq ishlari. 1 daqiqada ariza qoldiring — usta bepul o'lchab beradi." });
await call('setMyShortDescription', { language_code: 'ru', short_description: 'Профессиональные штукатурные работы. Заявка за 1 минуту — бесплатный замер.' });
await call('setMyDescription', { description: "🧱 Suvoq Pro — gipsli, sementli, dekorativ suvoq va shpaklyovka ishlari.\n\n✅ Bepul o'lchov\n✅ Ish kafolati\n✅ Toza ishlash\n\n«Start» tugmasini bosing va ariza qoldiring!" });
await call('setMyDescription', { language_code: 'ru', description: '🧱 Suvoq Pro — гипсовая, цементная, декоративная штукатурка и шпаклёвка.\n\n✅ Бесплатный замер\n✅ Гарантия\n✅ Чистая работа\n\nНажмите «Старт» и оставьте заявку!' });
