import { BRAND } from '../assets/config.js';
import { tg, webhookSecret, appUrl, BOT_TOKEN } from './_lib/telegram.js';

// Telegram webhook: replies to /start with a button that opens the Mini App.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('ok');
  if (!BOT_TOKEN() || req.headers['x-telegram-bot-api-secret-token'] !== webhookSecret()) {
    return res.status(401).send('unauthorized');
  }

  const update = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const msg = update.message;
  if (!msg || msg.chat?.type !== 'private') return res.status(200).send('ok');

  // /id — shows the user's Telegram ID (needed to add a new admin to ADMIN_CHAT_ID)
  if (/^\/id\b/.test(msg.text || '')) {
    await tg('sendMessage', {
      chat_id: msg.chat.id,
      text: `🆔 Sizning Telegram ID raqamingiz / Ваш Telegram ID:\n\n<code>${msg.chat.id}</code>`,
      parse_mode: 'HTML',
    }).catch((e) => console.error(e));
    return res.status(200).send('ok');
  }

  const ru = msg.from?.language_code === 'ru';
  const url = appUrl(req);
  const text = ru
    ? `👋 Здравствуйте, <b>${escape(msg.from?.first_name)}</b>!\n\n<b>${escape(BRAND.name)}</b> — профессиональные штукатурные работы.\n\nНажмите кнопку ниже, выберите услугу и оставьте заявку — мастер свяжется с вами и бесплатно сделает замер.`
    : `👋 Assalomu alaykum, <b>${escape(msg.from?.first_name)}</b>!\n\n<b>${escape(BRAND.name)}</b> — professional suvoq işlari.\n\nPastdagi tugmani bosing, xizmatni tanlang va ariza qoldiring — usta siz bilan boğlanib, bepul ölçab beradi.`;

  try {
    const reply_markup = {
      inline_keyboard: [[{ text: ru ? '🧱 Вызвать мастера' : '🧱 Usta çaqiriş', web_app: { url } }]],
    };
    // welcome with the master's picture; fall back to plain text if the photo can't be sent
    await tg('sendPhoto', { chat_id: msg.chat.id, photo: `${url}/assets/usta.jpg`, caption: text, parse_mode: 'HTML', reply_markup })
      .catch(() => tg('sendMessage', { chat_id: msg.chat.id, text, parse_mode: 'HTML', reply_markup }));
  } catch (e) {
    console.error(e);
  }
  return res.status(200).send('ok');
}

function escape(s) {
  return String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
}
