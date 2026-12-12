import { tg, esc, verifyInitData, BOT_TOKEN, admins, notifyAdmins, body } from './_lib/telegram.js';
import { getProducts, getRate, newOrderId, saveOrder, addOrderIndex } from './_lib/store.js';
import { adminText, adminButtons, orderLine } from './_lib/orders.js';
import { REGIONS, NO_RETURNS, PREPAY_PERCENT, SHOP, cartTotals, fmtUsd, fmtSum } from '../assets/config.js';

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

// POST /api/order — places an order. Prices are recomputed on the server from the catalogue.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!BOT_TOKEN() || !admins().length) return res.status(500).json({ ok: false, error: 'server not configured' });

  const b = body(req);
  const user = verifyInitData(b.initData);
  if (!user) return res.status(401).json({ ok: false, error: 'unauthorized' });

  const name = str(b.name, 60), phone = str(b.phone, 20), address = str(b.address, 300), comment = str(b.comment, 500);
  const region = REGIONS.includes(b.region) ? b.region : null;
  const lang = b.lang === 'ru' ? 'ru' : 'uz';
  if (name.length < 2 || !/^\+\d{9,15}$/.test(phone) || !region || address.length < 3) return res.status(400).json({ ok: false, error: 'invalid' });
  if (NO_RETURNS && b.agree !== true) return res.status(400).json({ ok: false, error: 'agree' });
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 30) return res.status(400).json({ ok: false, error: 'cart' });

  const [catalogue, rate] = await Promise.all([getProducts(), getRate()]);
  const items = [], lines = [];
  for (const it of b.items) {
    const p = catalogue.find((x) => x.id === it?.id && !x.hidden);
    const qty = Math.round(Number(it?.qty));
    const size = str(it?.size, 12);
    if (!p || !(qty >= 1 && qty <= 20)) return res.status(409).json({ ok: false, error: 'gone', id: it?.id });
    if (p.sizes?.length && !p.sizes.includes(size)) return res.status(409).json({ ok: false, error: 'size', id: p.id });
    items.push(orderLine(p, size, qty)); lines.push({ p, qty });
  }
  const totals = cartTotals(lines, rate);

  const order = {
    id: await newOrderId(), at: Date.now(), status: 'new', lang, rate, items, totals,
    name, phone, region, address, comment,
    user: { id: user.id, username: user.username || '', first_name: user.first_name || '' },
    adminMsgs: [],
  };
  order.adminMsgs = await notifyAdmins({ text: adminText(order), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: adminButtons(order) });
  if (!order.adminMsgs.length) return res.status(502).json({ ok: false, error: 'notify failed' });
  await saveOrder(order);
  await addOrderIndex(order);

  // confirmation to the customer
  const ru = lang === 'ru';
  const list = items.map((i) => `• ${esc(i.name)} (${esc(i.size || '—')}) × ${i.qty}`).join('\n');
  const pay = totals.prepay
    ? (ru ? `\n\n⚠️ Товары под заказ требуют предоплаты ${PREPAY_PERCENT}%: <b>${fmtUsd(totals.prepay)} ≈ ${fmtSum(totals.prepaySum)} сум</b>. Менеджер пришлёт реквизиты.`
          : `\n\n⚠️ Zakaz kiyimlar uçun ${PREPAY_PERCENT}% oldindan tölov: <b>${fmtUsd(totals.prepay)} ≈ ${fmtSum(totals.prepaySum)} söm</b>. Menejer karta raqamini yuboradi.`)
    : '';
  const text = ru
    ? `✅ <b>Заказ #${order.id} принят!</b>\n\n${list}\n\nИтого: <b>${fmtUsd(totals.total)} ≈ ${fmtSum(totals.totalSum)} сум</b>${pay}\n\nСтатус заказа можно смотреть в магазине → «Мои заказы». Вопросы: @${SHOP.manager}`
    : `✅ <b>#${order.id} buyurtmangiz qabul qilindi!</b>\n\n${list}\n\nJami: <b>${fmtUsd(totals.total)} ≈ ${fmtSum(totals.totalSum)} söm</b>${pay}\n\nBuyurtma holatini dökondagi «Buyurtmalarim» bölimida köring. Savollar: @${SHOP.manager}`;
  await tg('sendMessage', { chat_id: user.id, text, parse_mode: 'HTML' }).catch(() => {});

  return res.status(200).json({ ok: true, id: order.id, totals });
}
