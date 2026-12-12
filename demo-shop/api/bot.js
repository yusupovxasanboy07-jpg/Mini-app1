// Telegram webhook (/api/bot).
//  • customers: /start → button that opens the shop
//  • admins (ADMIN_CHAT_ID): add products step by step, list/hide/delete them, set the dollar rate,
//    move orders through their statuses (the customer is notified automatically)
import { tg, esc, webhookSecret, appUrl, BOT_TOKEN, isAdmin, body } from './_lib/telegram.js';
import * as db from './_lib/store.js';
import { adminText, adminButtons, customerStatusText, nextStatus, statusLabel, catName } from './_lib/orders.js';
import { SHOP, CATEGORIES, SIZE_PRESETS, CARGO_PER_KG, cargoOf, unitTotal, toSum, fmtUsd, fmtSum } from '../assets/config.js';

const KB = { // admin reply keyboard
  keyboard: [[{ text: '➕ Kiyim qöşiş' }, { text: '📋 Kiyimlar' }], [{ text: '📦 Buyurtmalar' }, { text: '💱 Kurs' }]],
  resize_keyboard: true, is_persistent: true,
};
const send = (chat_id, text, extra = {}) => tg('sendMessage', { chat_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });
const num = (s) => { const v = Number(String(s || '').replace(/[$\s]/g, '').replace(',', '.')); return Number.isFinite(v) && v > 0 ? v : null; };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(200).send('ok');
  if (!BOT_TOKEN() || req.headers['x-telegram-bot-api-secret-token'] !== webhookSecret()) return res.status(401).send('unauthorized');
  const u = body(req);
  try {
    if (u.callback_query) await onCallback(u.callback_query, req);
    else if (u.message?.chat?.type === 'private') await onMessage(u.message, req);
  } catch (e) {
    console.error(e);
  }
  return res.status(200).send('ok');
}

// ---------------------------------------------------------------- messages
async function onMessage(msg, req) {
  const chat = msg.chat.id, text = (msg.text || '').trim(), admin = isAdmin(chat);

  if (/^\/id\b/.test(text)) return send(chat, `🆔 Telegram ID: <code>${chat}</code>`);
  if (/^\/start\b/.test(text) || !admin) return welcome(msg, req, admin);

  if (/^\/(cancel|bekor)\b/.test(text)) { await db.clearDraft(chat); await db.clearDraftImgs(chat); return send(chat, '❌ Bekor qilindi.', { reply_markup: KB }); }
  if (text === '➕ Kiyim qöşiş' || /^\/add\b/.test(text)) return startAdd(chat);
  if (text === '📋 Kiyimlar' || /^\/list\b/.test(text)) return listProducts(chat, 0);
  if (text === '📦 Buyurtmalar' || /^\/orders\b/.test(text)) return listOrders(chat);
  if (text === '💱 Kurs' || /^\/kurs\b/.test(text)) {
    const v = num(text.split(/\s+/)[1]);
    if (v) return setRate(chat, v);
    await db.setDraft(chat, { step: 'rate' });
    return send(chat, `💱 Hozirgi kurs: <b>1$ = ${fmtSum(await db.getRate())} söm</b>\n\nYangi kursni yozing (masalan: <code>12950</code>):`);
  }
  if (/^\/(admin|help)\b/.test(text)) return send(chat, HELP, { reply_markup: KB });

  const d = await db.getDraft(chat);
  if (!d) return send(chat, 'Pastdagi tugmalardan birini tanlang 👇', { reply_markup: KB });
  return onDraftInput(chat, d, msg);
}

const HELP = `🛠 <b>Admin paneli</b>

➕ <b>Kiyim qöşiş</b> — rasm yuborasiz, bot qolganini söraydi
📋 <b>Kiyimlar</b> — narxni özgartiriş, yaşiriş (sotildi), öçiriş
📦 <b>Buyurtmalar</b> — oxirgi buyurtmalar va holati
💱 <b>Kurs</b> — dollar kursini yangilaş

Buyurtma kelganda uning ostidagi tugma bilan holatini özgartirasiz, mijozga xabar özi boradi.
Istalgan payt /cancel — amalni bekor qiliş.`;

async function welcome(msg, req, admin) {
  const ru = msg.from?.language_code === 'ru';
  const name = esc(msg.from?.first_name || '');
  const text = ru
    ? `👋 Здравствуйте, <b>${name}</b>!\n\n<b>${esc(SHOP.name)}</b> — стильная одежда в наличии и под заказ.\n\n✅ В наличии — доставка за 1–3 дня\n📦 Под заказ — цена с карго считается автоматически\n🚚 Доставка по всему Узбекистану\n\nНажмите кнопку ниже, чтобы открыть магазин 👇`
    : `👋 Assalomu alaykum, <b>${name}</b>!\n\n<b>${esc(SHOP.name)}</b> — tayyor va zakazga zamonaviy kiyimlar.\n\n✅ Tayyor bor — 1–3 kunda yetkazamiz\n📦 Zakazga — kargo bilan narx avtomatik hisoblanadi\n🚚 Özbekiston böylab yetkazib beriş\n\nDökonni oçiş uçun pastdagi tugmani bosing 👇`;
  await send(msg.chat.id, text, { reply_markup: { inline_keyboard: [[{ text: ru ? '🛍 Открыть магазин' : '🛍 Dökonni oçiş', web_app: { url: appUrl(req) } }]] } });
  if (admin) await send(msg.chat.id, HELP, { reply_markup: KB });
}

// ---------------------------------------------------------------- adding a product
async function startAdd(chat) {
  await db.clearDraftImgs(chat);
  await db.setDraft(chat, { step: 'photo' });
  return send(chat, '📷 <b>1/7.</b> Kiyimning rasmini yuboring (1–5 ta rasm).\n\n<i>Bekor qiliş: /cancel</i>');
}

const askName = (chat) => send(chat, '✏️ <b>2/7.</b> Kiyimning nomini yozing.\n<i>Masalan: Oversize hudi «Basic»</i>');
const askCat = (chat) => send(chat, '🗂 <b>3/7.</b> Bölimni tanlang:', { reply_markup: { inline_keyboard: chunk(CATEGORIES.map((c) => ({ text: c.uz, callback_data: `add:cat:${c.id}` })), 2) } });
const askType = (chat) => send(chat, '📦 <b>4/7.</b> Bu kiyim hozir bormi yoki zakazgami?', { reply_markup: { inline_keyboard: [[{ text: '✅ Tayyor bor', callback_data: 'add:type:stock' }, { text: '📦 Zakazga', callback_data: 'add:type:order' }]] } });
const askPrice = (chat, d) => send(chat, `💵 <b>5/7.</b> Kiyimning narxini <b>dollarda</b> yozing${d.type === 'order' ? ' (kargosiz)' : ''}.\n<i>Masalan: 45</i>`);
const askWeight = (chat) => send(chat, `⚖️ <b>6/7.</b> Kiyimning taxminiy vaznini tanlang yoki yozing (kg).\nKargo: 1 kg = ${fmtUsd(CARGO_PER_KG)}`, {
  reply_markup: { inline_keyboard: chunk(['0.3', '0.5', '0.8', '1', '1.5', '2'].map((w) => ({ text: `${w} kg · ${fmtUsd(Number(w) * CARGO_PER_KG)}`, callback_data: `add:w:${w}` })), 3) },
});
const askDays = (chat) => send(chat, '🗓 Neçta kunda yetib keladi? Tanlang yoki yozing:', { reply_markup: { inline_keyboard: [['7–10', '10–15', '15–20', '20–30'].map((x) => ({ text: `${x} kun`, callback_data: `add:days:${x}` }))] } });
function sizesKb(d) {
  const preset = d.cat === 'shoes' ? SIZE_PRESETS.shoes : SIZE_PRESETS.clothes;
  const sel = new Set(d.sizes || []);
  const rows = chunk(preset.map((s) => ({ text: (sel.has(s) ? '✅ ' : '') + s, callback_data: `add:sz:${s}` })), 4);
  rows.push([{ text: (sel.has('One size') ? '✅ ' : '') + 'Bir ölçam', callback_data: 'add:sz:One size' }]);
  rows.push([{ text: '➡️ Tayyor', callback_data: 'add:szdone' }]);
  return { inline_keyboard: rows };
}
const askSizes = (chat, d) => send(chat, `📏 <b>${d.type === 'order' ? 7 : 6}/7.</b> Ölçamlarni belgilang (bir neçtasini tanlaş mumkin) yoki yozing, masalan: <code>S M L</code>`, { reply_markup: sizesKb(d) });

async function askConfirm(chat, d) {
  const imgs = await db.getDraftImgs(chat);
  const p = { ...d, img: imgs.map((f) => 'tg:' + f) };
  const rate = await db.getRate();
  const caption = [
    `<b>${esc(p.name)}</b>`,
    `${catName(p.cat)} · ${p.type === 'order' ? `📦 Zakazga (${esc(p.days)} kun)` : '✅ Tayyor bor'}`,
    '',
    p.type === 'order'
      ? `💵 ${fmtUsd(p.price)} + ✈️ kargo ${fmtUsd(cargoOf(p))} (${p.weight} kg)\n💰 <b>Jami: ${fmtUsd(unitTotal(p))} ≈ ${fmtSum(toSum(unitTotal(p), rate))} söm</b>`
      : `💰 <b>${fmtUsd(p.price)} ≈ ${fmtSum(toSum(p.price, rate))} söm</b>`,
    `📏 ${esc((p.sizes || []).join(', ') || '—')}`,
    '',
    'Hammasi töğrimi?',
  ].join('\n');
  const reply_markup = { inline_keyboard: [[{ text: '✅ Saqlaş', callback_data: 'add:save' }, { text: '❌ Bekor qiliş', callback_data: 'add:cancel' }]] };
  await db.setDraft(chat, { ...d, step: 'confirm' });
  return tg('sendPhoto', { chat_id: chat, photo: imgs[0], caption, parse_mode: 'HTML', reply_markup });
}

async function onDraftInput(chat, d, msg) {
  const text = (msg.text || '').trim();
  switch (d.step) {
    case 'photo': {
      const ph = msg.photo?.[msg.photo.length - 1];
      if (!ph) return send(chat, '📷 Iltimos, rasm yuboring. (Fayl emas, oddiy rasm körinişida.)');
      const n = await db.addDraftImg(chat, ph.file_id);
      if (n >= 5) { await db.setDraft(chat, { step: 'name' }); return askName(chat); }
      if (msg.media_group_id && n > 1) return; // album: one prompt is enough
      return send(chat, `✅ Rasm qabul qilindi. Yana rasm yuboring yoki davom eting.`, { reply_markup: { inline_keyboard: [[{ text: '➡️ Davom etiş', callback_data: 'add:next' }]] } });
    }
    case 'name':
      if (text.length < 2) return askName(chat);
      await db.setDraft(chat, { ...d, name: text.slice(0, 80), step: 'cat' });
      return askCat(chat);
    case 'price': {
      const v = num(text); if (!v || v > 100000) return send(chat, '❗ Narxni raqam bilan yozing, masalan: <code>45</code>');
      const nd = { ...d, price: Math.round(v * 100) / 100, step: d.type === 'order' ? 'weight' : 'sizes' };
      await db.setDraft(chat, nd);
      return d.type === 'order' ? askWeight(chat) : askSizes(chat, nd);
    }
    case 'weight': {
      const v = num(text); if (!v || v > 50) return send(chat, '❗ Vaznni kg da yozing, masalan: <code>0.8</code>');
      await db.setDraft(chat, { ...d, weight: v, step: 'days' });
      return askDays(chat);
    }
    case 'days':
      if (!/\d/.test(text)) return askDays(chat);
      await db.setDraft(chat, { ...d, days: text.replace(/\s*kun\s*$/i, '').slice(0, 12), step: 'sizes' });
      return askSizes(chat, { ...d, sizes: [] });
    case 'sizes': {
      const sizes = text.split(/[\s,;]+/).filter(Boolean).map((s) => s.toUpperCase().slice(0, 8)).slice(0, 12);
      if (!sizes.length) return askSizes(chat, d);
      return askConfirm(chat, { ...d, sizes });
    }
    case 'rate': {
      const v = num(text); if (!v || v < 1000 || v > 100000) return send(chat, '❗ Kursni raqam bilan yozing, masalan: <code>12950</code>');
      await db.clearDraft(chat); return setRate(chat, v);
    }
    case 'editprice': {
      const v = num(text); if (!v) return send(chat, '❗ Narxni raqam bilan yozing, masalan: <code>45</code>');
      const list = await db.getProducts(); const p = list.find((x) => x.id === d.id);
      await db.clearDraft(chat);
      if (!p) return send(chat, 'Kiyim topilmadi.', { reply_markup: KB });
      p.price = Math.round(v * 100) / 100; await db.saveProducts(list);
      return send(chat, `✅ <b>${esc(p.name)}</b> narxi: ${fmtUsd(p.price)}`, { reply_markup: KB });
    }
    default:
      return send(chat, 'Pastdagi tugmalardan birini tanlang 👇', { reply_markup: KB });
  }
}

async function setRate(chat, v) {
  await db.setRate(Math.round(v));
  return send(chat, `✅ Yangi kurs: <b>1$ = ${fmtSum(Math.round(v))} söm</b>\nDökondagi hamma narxlar avtomatik yangilandi.`, { reply_markup: KB });
}

// ---------------------------------------------------------------- lists
const PAGE = 8;
async function listProducts(chat, page, editMsg) {
  const list = await db.getProducts();
  if (!list.length) return send(chat, 'Hali kiyim yöq. «➕ Kiyim qöşiş» tugmasini bosing.', { reply_markup: KB });
  const pages = Math.ceil(list.length / PAGE); page = Math.min(Math.max(0, page), pages - 1);
  const items = list.slice(page * PAGE, page * PAGE + PAGE);
  const rows = items.map((p) => [{ text: `${p.hidden ? '🙈 ' : p.type === 'order' ? '📦 ' : '✅ '}${p.name} · ${fmtUsd(p.price)}`, callback_data: `pr:${p.id}` }]);
  const nav = [];
  if (page > 0) nav.push({ text: '⬅️', callback_data: `pl:${page - 1}` });
  if (page < pages - 1) nav.push({ text: '➡️', callback_data: `pl:${page + 1}` });
  if (nav.length) rows.push(nav);
  const text = `📋 <b>Kiyimlar</b> (${list.length} ta) · ${page + 1}/${pages}\n✅ tayyor · 📦 zakaz · 🙈 yaşirilgan\n\nBirini tanlang:`;
  if (editMsg) return tg('editMessageText', { chat_id: chat, message_id: editMsg, text, parse_mode: 'HTML', reply_markup: { inline_keyboard: rows } });
  return send(chat, text, { reply_markup: { inline_keyboard: rows } });
}

async function productCard(chat, id) {
  const p = (await db.getProducts()).find((x) => x.id === id);
  if (!p) return send(chat, 'Kiyim topilmadi.');
  const rate = await db.getRate();
  const caption = `<b>${esc(p.name)}</b>${p.hidden ? '  🙈 <i>yaşirilgan</i>' : ''}\n${catName(p.cat)} · ${p.type === 'order' ? `📦 Zakazga (${esc(p.days)} kun, ${p.weight} kg)` : '✅ Tayyor bor'}\n💰 ${fmtUsd(unitTotal(p))} ≈ ${fmtSum(toSum(unitTotal(p), rate))} söm\n📏 ${esc((p.sizes || []).join(', ') || '—')}`;
  const reply_markup = { inline_keyboard: [
    [{ text: '💵 Narxni özgartiriş', callback_data: `pp:${p.id}` }],
    [{ text: p.hidden ? '👁 Körsatiş' : '🙈 Yaşiriş (sotildi)', callback_data: `ph:${p.id}` }, { text: '🗑 Öçiriş', callback_data: `pd:${p.id}` }],
  ] };
  const ref = (p.img || [])[0] || '';
  const photo = ref.startsWith('tg:') ? ref.slice(3) : ref ? `${process.env.APP_URL || ''}${ref}` : '';
  if (photo && (ref.startsWith('tg:') || process.env.APP_URL)) return tg('sendPhoto', { chat_id: chat, photo, caption, parse_mode: 'HTML', reply_markup }).catch(() => send(chat, caption, { reply_markup }));
  return send(chat, caption, { reply_markup });
}

async function listOrders(chat) {
  const list = await db.recentOrders(10);
  if (!list.length) return send(chat, 'Hali buyurtma yöq.', { reply_markup: KB });
  const lines = list.map((o) => `<b>#${o.id}</b> · ${statusLabel(o.status)} · ${fmtUsd(o.totals.total)} · ${esc(o.name)}`);
  const rows = chunk(list.map((o) => ({ text: `#${o.id}`, callback_data: `or:${o.id}` })), 5);
  return send(chat, `📦 <b>Oxirgi buyurtmalar</b>\n\n${lines.join('\n')}\n\nBatafsil körish uçun raqamni bosing:`, { reply_markup: { inline_keyboard: rows } });
}

// ---------------------------------------------------------------- buttons
async function onCallback(q) {
  const chat = q.message?.chat?.id ?? q.from.id, data = q.data || '';
  const ack = (text, alert) => tg('answerCallbackQuery', { callback_query_id: q.id, text, show_alert: !!alert }).catch(() => {});
  if (!isAdmin(q.from.id)) return ack('⛔');

  if (data.startsWith('st:')) return changeStatus(q, ack);

  if (data.startsWith('add:')) {
    const d = await db.getDraft(chat);
    if (!d) return ack('Bu amal eskirgan. Qaytadan boşlang.', true);
    const [, act, val] = data.split(':');
    await ack();
    if (act === 'next' && d.step === 'photo') { await db.setDraft(chat, { step: 'name' }); return askName(chat); }
    if (act === 'cat' && d.step === 'cat') { await db.setDraft(chat, { ...d, cat: val, step: 'type' }); return askType(chat); }
    if (act === 'type' && d.step === 'type') { const nd = { ...d, type: val, step: 'price' }; await db.setDraft(chat, nd); return askPrice(chat, nd); }
    if (act === 'w' && d.step === 'weight') { await db.setDraft(chat, { ...d, weight: Number(val), step: 'days' }); return askDays(chat); }
    if (act === 'days' && d.step === 'days') { const nd = { ...d, days: val, step: 'sizes', sizes: [] }; await db.setDraft(chat, nd); return askSizes(chat, nd); }
    if (act === 'sz' && d.step === 'sizes') {
      const s = new Set(d.sizes || []); s.has(val) ? s.delete(val) : s.add(val);
      const nd = { ...d, sizes: [...s] }; await db.setDraft(chat, nd);
      return tg('editMessageReplyMarkup', { chat_id: chat, message_id: q.message.message_id, reply_markup: sizesKb(nd) }).catch(() => {});
    }
    if (act === 'szdone' && d.step === 'sizes') {
      if (!d.sizes?.length) return send(chat, '❗ Kamida bitta ölçamni tanlang.');
      const preset = d.cat === 'shoes' ? SIZE_PRESETS.shoes : [...SIZE_PRESETS.clothes, 'One size'];
      return askConfirm(chat, { ...d, sizes: preset.filter((x) => d.sizes.includes(x)) });
    }
    if (act === 'save' && d.step === 'confirm') {
      const imgs = await db.getDraftImgs(chat);
      const p = { id: 'p' + Date.now().toString(36), name: d.name, cat: d.cat, type: d.type, price: d.price, weight: d.type === 'order' ? d.weight : 0,
        days: d.type === 'order' ? d.days : '', sizes: d.sizes, img: imgs.map((f) => 'tg:' + f), isNew: true, at: Date.now() };
      await db.upsertProduct(p); await db.clearDraft(chat); await db.clearDraftImgs(chat);
      return send(chat, `✅ <b>${esc(p.name)}</b> dökonga qöşildi!\n\nYana qöşasizmi?`, { reply_markup: { inline_keyboard: [[{ text: '➕ Yana kiyim qöşiş', callback_data: 'again' }]] } });
    }
    if (act === 'cancel') { await db.clearDraft(chat); await db.clearDraftImgs(chat); return send(chat, '❌ Bekor qilindi.', { reply_markup: KB }); }
    return;
  }
  if (data === 'again') { await ack(); return startAdd(chat); }
  if (data.startsWith('pl:')) { await ack(); return listProducts(chat, Number(data.slice(3)), q.message.message_id); }
  if (data.startsWith('pr:')) { await ack(); return productCard(chat, data.slice(3)); }
  if (data.startsWith('or:')) {
    await ack(); const o = await db.getOrder(data.slice(3));
    if (!o) return send(chat, 'Buyurtma topilmadi.');
    return send(chat, adminText(o), { reply_markup: adminButtons(o) });
  }
  if (data.startsWith('pp:')) { await ack(); await db.setDraft(chat, { step: 'editprice', id: data.slice(3) }); return send(chat, '💵 Yangi narxni dollarda yozing:'); }
  if (data.startsWith('ph:') || data.startsWith('pd:') || data.startsWith('px:')) {
    const id = data.slice(3); const list = await db.getProducts(); const p = list.find((x) => x.id === id);
    if (!p) return ack('Kiyim topilmadi', true);
    if (data.startsWith('pd:')) { await ack(); return send(chat, `🗑 <b>${esc(p.name)}</b> butunlay öçirilsinmi?`, { reply_markup: { inline_keyboard: [[{ text: '🗑 Ha, öçir', callback_data: `px:${id}` }]] } }); }
    if (data.startsWith('px:')) { await db.removeProduct(id); await ack('Öçirildi'); return send(chat, `🗑 <b>${esc(p.name)}</b> öçirildi.`, { reply_markup: KB }); }
    p.hidden = !p.hidden; await db.saveProducts(list);
    await ack(p.hidden ? 'Yaşirildi' : 'Körsatildi');
    return send(chat, p.hidden ? `🙈 <b>${esc(p.name)}</b> dökondan yaşirildi.` : `👁 <b>${esc(p.name)}</b> yana dökonda körinadi.`, { reply_markup: KB });
  }
  return ack();
}

async function changeStatus(q, ack) {
  const [, id, st] = q.data.split(':');
  const o = await db.getOrder(id);
  if (!o) return ack('Buyurtma topilmadi', true);
  const nx = nextStatus(o);
  if (o.status === 'done' || o.status === 'cancelled' || (st !== 'cancelled' && st !== nx?.id)) return ack('Holat allaqaçon özgargan', true);
  o.status = st; o.history = [...(o.history || []), { st, at: Date.now(), by: q.from.id }];
  await db.saveOrder(o);
  await ack(statusLabel(st));
  // refresh the order card for every admin
  const text = adminText(o).replace('Yangi buyurtma', 'Buyurtma'), reply_markup = adminButtons(o);
  const msgs = [...(o.adminMsgs || [])];
  if (q.message && !msgs.some(([c, m]) => String(c) === String(q.message.chat.id) && m === q.message.message_id)) msgs.push([q.message.chat.id, q.message.message_id]);
  await Promise.allSettled(msgs.map(([chat_id, message_id]) => tg('editMessageText', { chat_id, message_id, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup })));
  await tg('sendMessage', { chat_id: o.user.id, text: customerStatusText(o), parse_mode: 'HTML' }).catch(() => {});
}

function chunk(a, n) { const out = []; for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }
