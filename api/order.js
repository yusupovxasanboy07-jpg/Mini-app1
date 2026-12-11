import { BRAND, SHOW_PRICES, findService, formatMoney } from '../assets/config.js';
import { tg, esc, verifyInitData, BOT_TOKEN } from './_lib/telegram.js';

const SURFACE = { wall: 'Devor', ceiling: 'Şift', both: 'Devor + şift', facade: 'Fasad' };
const WHEN = { today: 'Bugun', tomorrow: 'Ertaga', week: 'Şu hafta', agree: 'Kelişiladi' };
const TIME = { morning: 'ertalab', afternoon: 'tuşdan keyin', evening: 'keçqurun' };

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!BOT_TOKEN() || !process.env.ADMIN_CHAT_ID) {
    return res.status(500).json({ ok: false, error: 'server not configured' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  const user = verifyInitData(body.initData);
  if (!user) return res.status(401).json({ ok: false, error: 'unauthorized' });

  const service = findService(body.service);
  const name = str(body.name, 60);
  const phone = str(body.phone, 20);
  const address = str(body.address, 300);
  const comment = str(body.comment, 500);
  const area = body.area == null ? null : Math.round(Number(body.area));
  const lang = ['ru', 'uzc'].includes(body.lang) ? body.lang : 'uz';

  if (!service || name.length < 2 || !/^\+\d{9,15}$/.test(phone) || address.length < 3) {
    return res.status(400).json({ ok: false, error: 'invalid' });
  }
  if (area != null && !(area >= 1 && area <= 100000)) {
    return res.status(400).json({ ok: false, error: 'invalid area' });
  }

  const id = (Date.now() % 1e6).toString().padStart(6, '0');
  const sum = area == null ? null : area * service.price;
  const cur = BRAND.currency.uz;
  const who = user.username ? `@${esc(user.username)}` : `<a href="tg://user?id=${user.id}">${esc(user.first_name || 'profil')}</a>`;

  const text = [
    `🧱 <b>Yangi ariza #${id}</b>`,
    '',
    `🛠 <b>Xizmat:</b> ${esc(service.name.uz)}`,
    `📐 <b>Maydon:</b> ${area == null ? "ölçaş kerak" : `${area} m²`} · ${SURFACE[body.surface] || '—'}`,
    SHOW_PRICES ? `💰 <b>Taxminiy narx:</b> ${sum == null ? "ölçovdan keyin" : `${formatMoney(sum)} ${cur}`}` : null,
    '',
    `👤 <b>Ism:</b> ${esc(name)}`,
    `📞 <b>Telefon:</b> ${esc(phone)}`,
    `📍 <b>Manzil:</b> ${esc(address)}`,
    `🗓 <b>Vaqt:</b> ${WHEN[body.when] || '—'}, ${TIME[body.time] || '—'}`,
    comment ? `💬 <b>Izoh:</b> ${esc(comment)}` : null,
    '',
    `✈️ Telegram: ${who} · til: ${{ uz: 'UZ', uzc: 'ЎЗ (kirill)', ru: 'RU' }[lang]}`,
  ]
    .filter((l) => l !== null)
    .join('\n');

  const buttons = [[{ text: "✉️ Mijozga yoziş", url: `tg://user?id=${user.id}` }]];

  // ADMIN_CHAT_ID may hold several IDs separated by commas: every admin gets the order
  const admins = process.env.ADMIN_CHAT_ID.split(',').map((s) => s.trim()).filter(Boolean);
  const results = await Promise.allSettled(
    admins.map((chat_id) =>
      tg('sendMessage', {
        chat_id,
        text,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        reply_markup: { inline_keyboard: buttons },
      }).catch(() =>
        // some clients reject tg:// buttons — retry without the button
        tg('sendMessage', { chat_id, text, parse_mode: 'HTML' })
      )
    )
  );
  results.forEach((r, i) => r.status === 'rejected' && console.error('admin notify failed', admins[i], r.reason));
  if (!results.some((r) => r.status === 'fulfilled')) {
    return res.status(502).json({ ok: false, error: 'notify failed' });
  }

  // Confirmation to the customer (ignored if they never opened the bot chat)
  const confirm =
    lang === 'ru'
      ? `✅ <b>Заявка #${id} принята!</b>\n\n${esc(service.name.ru)}${area ? `, ${area} м²` : ''}\nМастер скоро свяжется с вами по номеру ${esc(phone)}.`
      : lang === 'uzc'
      ? `✅ <b>#${id} рақамли аризангиз қабул қилинди!</b>\n\n${esc(service.name.uzc)}${area ? `, ${area} m²` : ''}\nУста тез орада ${esc(phone)} рақами орқали сиз билан боғланади.`
      : `✅ <b>#${id} raqamli arizangiz qabul qilindi!</b>\n\n${esc(service.name.uz)}${area ? `, ${area} m²` : ''}\nUsta tez orada ${esc(phone)} raqami orqali siz bilan boğlanadi.`;
  await tg('sendMessage', { chat_id: user.id, text: confirm, parse_mode: 'HTML' }).catch(() => {});

  return res.status(200).json({ ok: true, id });
}
