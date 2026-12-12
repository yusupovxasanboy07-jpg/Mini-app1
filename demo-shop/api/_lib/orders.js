// Shared helpers for products and orders (admin / customer messages, status flow).
import { SHOP, STATUSES, CANCELLED, CATEGORIES, cargoOf, unitTotal, fmtUsd, fmtSum, toSum, PREPAY_PERCENT } from '../../assets/config.js';
import { esc } from './telegram.js';

/** image reference -> URL usable by the Mini App ("tg:<file_id>" photos go through /api/photo) */
export const imgUrl = (ref) => (ref.startsWith('tg:') ? `/api/photo?id=${encodeURIComponent(ref.slice(3))}` : ref);

/** product as sent to the Mini App */
export const publicProduct = (p) => ({
  id: p.id, name: p.name, cat: p.cat, type: p.type, price: p.price, weight: p.weight || 0,
  days: p.days || '', sizes: p.sizes || [], img: (p.img || []).map(imgUrl), isNew: !!p.isNew,
});

const statusById = (id) => STATUSES.find((s) => s.id === id) || (id === 'cancelled' ? CANCELLED : STATUSES[0]);
export const hasOrderItems = (o) => o.items.some((i) => i.type === 'order');
export const flowFor = (o) => STATUSES.filter((s) => !s.order || hasOrderItems(o));

export function statusLabel(id, lang = 'uz') { const s = statusById(id); return `${s.icon} ${s[lang] || s.uz}`; }

export function nextStatus(o) {
  const flow = flowFor(o); const i = flow.findIndex((s) => s.id === o.status);
  return i >= 0 && i < flow.length - 1 ? flow[i + 1] : null;
}

/** message for the shop admins */
export function adminText(o) {
  const lines = o.items.map((i, n) =>
    `${n + 1}. <b>${esc(i.name)}</b> · ${esc(i.size || '—')} · ${i.qty} dona\n` +
    `    ${i.type === 'order' ? `📦 zakaz (${esc(i.days)} kun) · ${fmtUsd(i.price)} + kargo ${fmtUsd(i.cargo)}` : `✅ tayyor · ${fmtUsd(i.price)}`}`);
  const who = o.user.username ? `@${esc(o.user.username)}` : `<a href="tg://user?id=${o.user.id}">${esc(o.user.first_name || 'profil')}</a>`;
  return [
    `🛍 <b>Yangi buyurtma #${o.id}</b>   ${statusLabel(o.status)}`,
    '',
    ...lines,
    '',
    `💵 Kiyimlar: ${fmtUsd(o.totals.goods)}` + (o.totals.cargo ? `   ✈️ Kargo: ${fmtUsd(o.totals.cargo)}` : ''),
    `💰 <b>Jami: ${fmtUsd(o.totals.total)} ≈ ${fmtSum(o.totals.totalSum)} söm</b> (kurs ${fmtSum(o.rate)})`,
    o.totals.prepay ? `⚠️ Oldindan tölov (${PREPAY_PERCENT}%): <b>${fmtUsd(o.totals.prepay)} ≈ ${fmtSum(o.totals.prepaySum)} söm</b>` : null,
    '',
    `👤 ${esc(o.name)}   📞 ${esc(o.phone)}`,
    `📍 ${esc(o.region)}, ${esc(o.address)}`,
    o.comment ? `💬 ${esc(o.comment)}` : null,
    `✈️ ${who} · ${o.lang === 'ru' ? 'RU' : 'UZ'}`,
  ].filter((l) => l !== null).join('\n');
}

export function adminButtons(o) {
  if (o.status === 'done' || o.status === 'cancelled') return { inline_keyboard: [[{ text: '✉️ Mijozga yoziş', url: `tg://user?id=${o.user.id}` }]] };
  const nx = nextStatus(o);
  const rows = [];
  if (nx) rows.push([{ text: `➡️ ${nx.icon} ${nx.uz}`, callback_data: `st:${o.id}:${nx.id}` }]);
  rows.push([{ text: '✉️ Mijozga yoziş', url: `tg://user?id=${o.user.id}` }, { text: '❌ Bekor qiliş', callback_data: `st:${o.id}:cancelled` }]);
  return { inline_keyboard: rows };
}

/** customer notification when the status changes */
export function customerStatusText(o) {
  const ru = o.lang === 'ru';
  const head = ru ? `Заказ <b>#${o.id}</b>` : `<b>#${o.id}</b> buyurtmangiz`;
  const extra = {
    paid: ru ? 'Оплата получена, спасибо!' : 'Tölov qabul qilindi, rahmat!',
    shipped: ru ? 'Товар в пути. Мы сообщим, когда он прибудет.' : 'Kiyim yölda. Yetib kelganda xabar beramiz.',
    arrived: ru ? 'Скоро передадим в доставку.' : 'Tez orada yetkazib berişga topşiramiz.',
    delivering: ru ? 'Курьер скоро свяжется с вами.' : 'Kuryer tez orada siz bilan boğlanadi.',
    done: ru ? 'Спасибо за покупку! Будем рады видеть снова 🤍' : 'Xarid uçun rahmat! Yana kutib qolamiz 🤍',
    cancelled: ru ? `Если есть вопросы — пишите @${SHOP.manager}.` : `Savollar bölsa, @${SHOP.manager} ga yozing.`,
  }[o.status] || '';
  return `${statusLabel(o.status, ru ? 'ru' : 'uz')}\n\n${head}: ${ru ? 'статус обновлён' : 'holati yangilandi'}.\n${extra}`;
}

/** order line built from a product (prices are frozen at order time) */
export const orderLine = (p, size, qty) => ({
  id: p.id, name: p.name, type: p.type, size, qty, price: p.price, cargo: cargoOf(p), unit: unitTotal(p), days: p.days || '', img: (p.img || [])[0] || '',
});

export const catName = (id, lang = 'uz') => CATEGORIES.find((c) => c.id === id)?.[lang] || id;
export { toSum };
