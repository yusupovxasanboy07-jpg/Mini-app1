import { SHOP, CATEGORIES, REGIONS, CARGO_PER_KG, PREPAY_PERCENT, STOCK_DAYS, NO_RETURNS, cargoOf, unitTotal, toSum, fmtUsd, fmtSum, cartTotals } from './config.js';
import { T } from './i18n.js';

/* ------------------------------------------------------------ Telegram */
const tg = window.Telegram?.WebApp;
const inTG = !!(tg && tg.initData);
const ver = (v) => !!(tg?.isVersionAtLeast && tg.isVersionAtLeast(v));
const haptic = (k = 'tap') => { if (!ver('6.1')) return; try { k === 'tap' ? tg.HapticFeedback.selectionChanged() : k === 'ok' ? tg.HapticFeedback.notificationOccurred('success') : k === 'err' ? tg.HapticFeedback.notificationOccurred('error') : tg.HapticFeedback.impactOccurred('light'); } catch (_) {} };
function applyTheme() {
  const dark = tg?.colorScheme ? tg.colorScheme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (inTG && ver('6.1')) try { tg.setHeaderColor('secondary_bg_color'); tg.setBackgroundColor('secondary_bg_color'); } catch (_) {}
}
if (tg) { tg.ready(); tg.expand(); if (ver('7.7')) tg.disableVerticalSwipes(); tg.onEvent('themeChanged', applyTheme); if (ver('6.1')) tg.BackButton.onClick(() => back()); }
applyTheme();

/* ------------------------------------------------------------ state */
const user = tg?.initDataUnsafe?.user;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('ds_' + k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem('ds_' + k, JSON.stringify(v)) };
const S = {
  lang: store.get('lang', user?.language_code === 'ru' ? 'ru' : 'uz'),
  products: [], rate: 0, loaded: false,
  filter: 'all', cat: null,
  stack: [{ v: 'home' }],
  cart: store.get('cart', []),               // [{id, size, qty}]
  form: { name: [user?.first_name, user?.last_name].filter(Boolean).join(' '), phone: store.get('phone', '+998 '), region: store.get('region', ''), address: store.get('address', ''), comment: '', agree: false },
  errors: {}, sending: false, pick: {},      // pick: {size, qty} on the product page
  orders: null,
};
const t = (k, ...a) => { const v = T[S.lang][k]; return typeof v === 'function' ? v(...a) : v ?? k; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cur = () => S.stack[S.stack.length - 1];
const byId = (id) => S.products.find((p) => p.id === id);
const catName = (id) => CATEGORIES.find((c) => c.id === id)?.[S.lang] || '';
const saveCart = () => { store.set('cart', S.cart); renderTop(); };
const cartCount = () => S.cart.reduce((n, l) => n + l.qty, 0);
const cartLines = () => S.cart.map((l) => ({ ...l, p: byId(l.id) })).filter((l) => l.p);
const sum = (usd) => `${fmtSum(toSum(usd, S.rate))} ${t('sum')}`;

/* ------------------------------------------------------------ icons */
const I = {
  bag: '<path d="M5 8h14l-1.2 12.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  plane: '<path d="M10.5 13.5 3 11l1.5-1.5 7.5 1L16.5 6c1-1 2.5-1.2 3-.5s.5 2-.5 3l-4.5 4.5 1 7.5-1.5 1.5-2.5-7.5-3 3V20l-1.5 1-1-3-3-1L5 15.5h2.5l3-3Z"/>',
  truck: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
};
const ic = (n, s = 22, w = 1.9) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;

/* ------------------------------------------------------------ navigation */
const $top = document.getElementById('topbar'), $view = document.getElementById('view'), $cta = document.getElementById('cta');
function go(v, params = {}) { S.stack.push({ v, ...params }); S.errors = {}; document.getElementById('toast').hidden = true; haptic(); render(true); }
function back() { if (S.stack.length > 1) { S.stack.pop(); S.errors = {}; render(true); } }
function home() { S.stack = [{ v: 'home' }]; render(true); }

function render(scrollTop) {
  renderTop();
  const v = cur().v;
  ({ home: vHome, product: vProduct, cart: vCart, checkout: vCheckout, done: vDone, orders: vOrders })[v]();
  if (scrollTop) window.scrollTo(0, 0);
  if (inTG && ver('6.1')) S.stack.length > 1 ? tg.BackButton.show() : tg.BackButton.hide();
}
function renderTop() {
  const v = cur().v, n = cartCount();
  const right = `
    <div class="lang">${['uz', 'ru'].map((l) => `<button data-lang="${l}" class="${S.lang === l ? 'on' : ''}">${l.toUpperCase()}</button>`).join('')}</div>
    <button class="icon-btn" data-go="orders" aria-label="${t('myOrders')}">${ic('box', 20)}</button>
    <button class="icon-btn" data-go="cart" aria-label="${t('cart')}">${ic('bag', 21)}${n ? `<span class="badge-count">${n}</span>` : ''}</button>`;
  if (v === 'product') { $top.hidden = true; return; }
  $top.hidden = false;
  if (v === 'home') $top.innerHTML = `<div class="logo">${esc(SHOP.name)}</div>${right}`;
  else {
    const title = { cart: t('cart'), checkout: t('checkoutTitle'), orders: t('myOrders'), done: '' }[v];
    $top.innerHTML = `${inTG ? '' : `<button class="back" data-back>${ic('back', 22)}</button>`}<div class="title">${esc(title)}</div>${v === 'done' ? '' : right}`;
  }
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-lang],[data-go],[data-back],[data-home]');
  if (!el) return;
  if (el.dataset.lang) { S.lang = el.dataset.lang; store.set('lang', S.lang); haptic(); render(); }
  else if (el.dataset.go) { if (cur().v !== el.dataset.go) go(el.dataset.go); }
  else if ('back' in el.dataset) back();
  else if ('home' in el.dataset) home();
});
function cta(html, onClick, extra = '') {
  if (!html) { $cta.hidden = true; $cta.innerHTML = ''; return; }
  $cta.hidden = false;
  $cta.innerHTML = `${extra}<button class="btn" id="ctaBtn" ${S.sending ? 'disabled' : ''}>${html}</button>`;
  $cta.querySelector('#ctaBtn').onclick = onClick;
}
let toastTimer;
function toast(msg) { const el = document.getElementById('toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 2200); }

/* ------------------------------------------------------------ views */
function tagsOf(p) {
  return `<div class="tags">${p.isNew ? `<span class="tag new">${t('newBadge')}</span>` : ''}${p.type === 'order' ? `<span class="tag order">${ic('plane', 12, 2.2)}${t('orderBadge', p.days)}</span>` : `<span class="tag stock">${ic('check', 12, 2.6)}${t('stockBadge')}</span>`}</div>`;
}
function vHome() {
  if (!S.loaded) { $view.innerHTML = `<div class="empty"><div class="big">⏳</div></div>`; cta(); return; }
  const list = S.products.filter((p) => (S.filter === 'all' || p.type === S.filter) && (!S.cat || p.cat === S.cat));
  const cats = CATEGORIES.filter((c) => S.products.some((p) => p.cat === c.id));
  $view.innerHTML = `
    <div class="hero"><b>${esc(SHOP.tagline[S.lang])}</b><p>${t('delivery')}</p>
      <div class="facts"><span>✈️ ${t('cargoInfo', fmtUsd(CARGO_PER_KG))}</span><span>💱 ${t('rate', fmtSum(S.rate))}</span>${NO_RETURNS ? `<span>🚫 ${t('noReturns')}</span>` : ''}</div></div>
    <div class="seg">${['all', 'stock', 'order'].map((f) => `<button data-f="${f}" class="${S.filter === f ? 'on' : ''}">${t(f)}</button>`).join('')}</div>
    <div class="chips"><button class="chip ${!S.cat ? 'on' : ''}" data-c="">${t('all')}</button>${cats.map((c) => `<button class="chip ${S.cat === c.id ? 'on' : ''}" data-c="${c.id}">${esc(c[S.lang])}</button>`).join('')}</div>
    ${list.length ? `<div class="grid">${list.map((p, i) => `
      <button class="pcard" data-p="${p.id}" style="animation-delay:${Math.min(i, 8) * 35}ms">
        <div class="pimg"><img src="${esc(p.img[0] || '/assets/img/placeholder.jpg')}" alt="" loading="lazy" />${tagsOf(p)}</div>
        <div class="pinfo"><div class="pname">${esc(p.name)}</div>
          <div class="pprice"><b>${fmtUsd(unitTotal(p))}</b><small>${sum(unitTotal(p))}</small></div></div>
      </button>`).join('')}</div>` : `<div class="empty"><div class="big">🧺</div>${t('empty')}</div>`}`;
  $view.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { S.filter = b.dataset.f; haptic(); vHome(); }));
  $view.querySelectorAll('[data-c]').forEach((b) => (b.onclick = () => { S.cat = b.dataset.c || null; haptic(); vHome(); }));
  $view.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { S.pick = { size: null, qty: 1 }; go('product', { id: b.dataset.p }); }));
  const n = cartCount();
  n ? cta(`${ic('bag', 20)} ${t('cart')} · ${n}`, () => go('cart')) : cta();
}

function vProduct() {
  const p = byId(cur().id); if (!p) return home();
  const pk = S.pick, order = p.type === 'order';
  if (p.sizes.length === 1) pk.size = p.sizes[0];
  const unit = unitTotal(p);
  $view.innerHTML = `
    <div class="gallery"><div class="track">${(p.img.length ? p.img : ['/assets/img/placeholder.jpg']).map((src) => `<img src="${esc(src)}" alt="" />`).join('')}</div>
      ${inTG ? '' : `<button class="icon-btn float-back" data-back>${ic('back', 22)}</button>`}
      ${p.img.length > 1 ? `<div class="dots">${p.img.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}</div>
    <div class="sheet">
      <div class="badges">${order ? `<span class="pill order">${ic('plane', 14, 2.2)}${t('order')} · ${t('orderBadge', p.days)}</span>` : `<span class="pill stock">${ic('check', 14, 2.6)}${t('stock')}</span>`}<span class="pill" style="background:var(--accent-soft)">${esc(catName(p.cat))}</span></div>
      <div class="ptitle">${esc(p.name)}</div>
      <div class="bigprice"><b>${fmtUsd(unit)}</b><span>≈ ${sum(unit)}</span></div>
      <div class="section"><h4>${t('size')}</h4><div class="sizes" id="sizes">${p.sizes.map((s) => `<button class="size ${pk.size === s ? 'on' : ''}" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>
      <div class="section">
        ${order ? `<div class="row"><span>${t('price')}</span><b>${fmtUsd(p.price)}</b></div>
                   <div class="row"><span>${t('cargo', p.weight)}</span><b>${fmtUsd(cargoOf(p))}</b></div>` : ''}
        <div class="row total"><span>${t('total')}</span><b>${fmtUsd(unit)}<small>≈ ${sum(unit)}</small></b></div>
        <div class="row"><span>${t('qty')}</span><div class="stepper"><button data-q="-1">−</button><b>${pk.qty}</b><button data-q="1">+</button></div></div>
      </div>
      <div class="notes">
        <div class="note">${ic(order ? 'clock' : 'truck', 20)}<div>${order ? t('arrives', p.days) : t('inStock', STOCK_DAYS)}</div></div>
        ${order ? `<div class="note warn">${ic('card', 20)}<div>${t('prepayNote', PREPAY_PERCENT)}</div></div>` : ''}
        ${NO_RETURNS ? `<div class="note">${ic('ban', 20)}<div>${t('noReturns')}</div></div>` : ''}
      </div>
    </div>`;
  $view.querySelectorAll('[data-s]').forEach((b) => (b.onclick = () => { pk.size = b.dataset.s; haptic(); vProduct(); }));
  $view.querySelectorAll('[data-q]').forEach((b) => (b.onclick = () => { pk.qty = Math.min(20, Math.max(1, pk.qty + Number(b.dataset.q))); haptic(); vProduct(); }));
  const track = $view.querySelector('.track');
  track.onscroll = () => { const i = Math.round(track.scrollLeft / track.clientWidth); $view.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i)); };
  cta(`${t('addToCart')} <small>${fmtUsd(unit * pk.qty)}</small>`, () => {
    if (!pk.size) { haptic('err'); toast(t('chooseSize')); const el = document.getElementById('sizes'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); return; }
    const ex = S.cart.find((l) => l.id === p.id && l.size === pk.size);
    if (ex) ex.qty = Math.min(20, ex.qty + pk.qty); else S.cart.push({ id: p.id, size: pk.size, qty: pk.qty });
    saveCart(); haptic('ok'); toast(t('added'));
    cta(`${ic('bag', 20)} ${t('goCart')} · ${cartCount()}`, () => go('cart'));
  });
}

function summaryHtml(lines) {
  const s = cartTotals(lines, S.rate);
  return `<div class="section summary">
    <div class="row"><span>${t('goods')}</span><b>${fmtUsd(s.goods)}</b></div>
    ${s.cargo ? `<div class="row"><span>${t('cargoTotal')}</span><b>${fmtUsd(s.cargo)}</b></div>` : ''}
    <div class="row total"><span>${t('total')}</span><b>${fmtUsd(s.total)}<small>≈ ${fmtSum(s.totalSum)} ${t('sum')}</small></b></div>
    ${s.prepay ? `<div class="row"><span>${t('prepay')} (${PREPAY_PERCENT}%)</span><b style="color:var(--order)">${fmtUsd(s.prepay)}</b></div>` : ''}
  </div>`;
}
function vCart() {
  const lines = cartLines();
  if (!lines.length) {
    $view.innerHTML = `<div class="empty"><div class="big">🛍</div><b>${t('cartEmpty')}</b><p>${t('cartEmptyHint')}</p></div>`;
    cta(t('toShop'), home); return;
  }
  $view.innerHTML = `<div class="list">${lines.map((l, i) => `
    <div class="line"><img src="${esc(l.p.img[0] || '/assets/img/placeholder.jpg')}" alt="" />
      <div class="meta"><b>${esc(l.p.name)}</b>
        <small>${t('size')}: ${esc(l.size)} · ${l.p.type === 'order' ? `✈️ ${t('orderBadge', l.p.days)}` : `✅ ${t('stockBadge')}`}</small>
        <small>${fmtUsd(unitTotal(l.p))}${l.p.type === 'order' ? ` (${fmtUsd(l.p.price)} ${t('plusCargo')} ${fmtUsd(cargoOf(l.p))})` : ''}</small>
        <div class="bottom"><div class="stepper"><button data-i="${i}" data-d="-1">−</button><b>${l.qty}</b><button data-i="${i}" data-d="1">+</button></div>
          <button class="del" data-del="${i}" aria-label="delete">${ic('trash', 20)}</button></div></div></div>`).join('')}</div>
    ${summaryHtml(lines)}
    ${lines.some((l) => l.p.type === 'order') ? `<div class="notes" style="padding:0 14px"><div class="note warn">${ic('card', 20)}<div>${t('prepayNote', PREPAY_PERCENT)}</div></div></div>` : ''}`;
  const live = S.cart.filter((l) => byId(l.id));
  $view.querySelectorAll('[data-d]').forEach((b) => (b.onclick = () => { const l = live[b.dataset.i]; l.qty = Math.max(1, Math.min(20, l.qty + Number(b.dataset.d))); saveCart(); haptic(); vCart(); }));
  $view.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => { const l = live[b.dataset.del]; S.cart = S.cart.filter((x) => x !== l); saveCart(); haptic('impact'); vCart(); }));
  cta(`${t('checkout')} <small>${fmtUsd(cartTotals(lines, S.rate).total)}</small>`, () => go('checkout'));
}

function fmtPhone(v) {
  const d = v.replace(/\D/g, '').replace(/^998/, '').slice(0, 9);
  const p = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
  return '+998 ' + p.join(' ');
}
function vCheckout() {
  const f = S.form, e = S.errors, lines = cartLines();
  if (!lines.length) return home();
  const fld = (k, label, input) => `<div class="field ${e[k] ? 'err' : ''}"><label>${label}</label>${input}${e[k] ? `<div class="msg">${e[k]}</div>` : ''}</div>`;
  $view.innerHTML = `<div class="form">
    ${fld('name', t('name'), `<input id="f_name" value="${esc(f.name)}" autocomplete="name" maxlength="60" />`)}
    ${fld('phone', t('phone'), `<input id="f_phone" value="${esc(f.phone)}" inputmode="tel" autocomplete="tel" />`)}
    ${fld('region', t('region'), `<select id="f_region"><option value="">${t('chooseRegion')}</option>${REGIONS.map((r) => `<option ${f.region === r ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>`)}
    ${fld('address', t('address'), `<input id="f_address" value="${esc(f.address)}" placeholder="${t('addressPh')}" maxlength="300" />`)}
    ${fld('comment', t('comment'), `<textarea id="f_comment" placeholder="${t('commentPh')}" maxlength="500">${esc(f.comment)}</textarea>`)}
    ${NO_RETURNS ? `<label class="check ${e.agree ? 'err' : ''}"><input type="checkbox" id="f_agree" ${f.agree ? 'checked' : ''} /><span>${t('agree')}</span></label>` : ''}
    <div class="note">${ic('info', 20)}<div>${t('payInfo', PREPAY_PERCENT)}</div></div>
  </div>${summaryHtml(lines)}`;
  const bind = (id, k, fn) => { const el = document.getElementById(id); if (el) el.oninput = el.onchange = () => { f[k] = fn ? fn(el) : el.type === 'checkbox' ? el.checked : el.value; if (S.errors[k]) { delete S.errors[k]; const w = el.closest('.field,.check'); w?.classList.remove('err'); w?.querySelector('.msg')?.remove(); } }; };
  bind('f_name', 'name'); bind('f_address', 'address'); bind('f_comment', 'comment'); bind('f_region', 'region'); bind('f_agree', 'agree');
  bind('f_phone', 'phone', (el) => (el.value = fmtPhone(el.value)));
  cta(S.sending ? t('sending') : `${t('placeOrder')} <small>${fmtUsd(cartTotals(lines, S.rate).total)}</small>`, submit);
}
async function submit() {
  const f = S.form, e = {};
  const phone = '+' + f.phone.replace(/\D/g, '');
  if (f.name.trim().length < 2) e.name = t('errName');
  if (!/^\+998\d{9}$/.test(phone)) e.phone = t('errPhone');
  if (!f.region) e.region = t('errRegion');
  if (f.address.trim().length < 3) e.address = t('errAddress');
  if (NO_RETURNS && !f.agree) e.agree = t('errAgree');
  S.errors = e;
  if (Object.keys(e).length) { haptic('err'); vCheckout(); document.querySelector('.err')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  if (!inTG) { toast(t('errOutside')); return; }
  S.sending = true; vCheckout();
  try {
    const r = await fetch('/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ initData: tg.initData, lang: S.lang, items: S.cart, name: f.name.trim(), phone, region: f.region, address: f.address.trim(), comment: f.comment.trim(), agree: f.agree }) });
    const d = await r.json().catch(() => ({}));
    if (!d.ok) throw new Error(d.error || 'net');
    store.set('phone', f.phone); store.set('region', f.region); store.set('address', f.address);
    S.cart = []; saveCart(); S.orders = null; f.comment = ''; f.agree = false;
    S.sending = false; haptic('ok'); S.stack = [{ v: 'home' }, { v: 'done', id: d.id }]; render(true);
  } catch (err) {
    haptic('err'); toast(err.message === 'gone' || err.message === 'size' ? t('errGone') : t('errNet'));
    if (err.message === 'gone') loadProducts();
  } finally { S.sending = false; if (cur().v === 'checkout') vCheckout(); }
}

function vDone() {
  $view.innerHTML = `<div class="done"><div class="ok">${ic('check', 44, 2.4)}</div><h2>${t('doneTitle', cur().id)}</h2><p>${t('doneText')}</p></div>`;
  cta(t('myOrders'), () => { S.stack = [{ v: 'home' }, { v: 'orders' }]; render(true); }, `<button class="btn ghost" data-home>${t('toShop')}</button>`);
}

async function vOrders() {
  cta();
  if (!inTG) { $view.innerHTML = `<div class="empty"><div class="big">📦</div>${t('errOutside')}</div>`; return; }
  if (!S.orders) {
    $view.innerHTML = `<div class="empty"><div class="big">⏳</div></div>`;
    try { const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: tg.initData }) }); S.orders = (await r.json()).orders || []; }
    catch { S.orders = []; }
    if (cur().v !== 'orders') return;
  }
  if (!S.orders.length) { $view.innerHTML = `<div class="empty"><div class="big">📦</div>${t('noOrders')}</div>`; return; }
  const MON = { uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyun', 'iyul', 'avg', 'sen', 'okt', 'noy', 'dek'], ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'] };
  const date = (ms) => { const d = new Date(ms); return `${d.getDate()} ${MON[S.lang][d.getMonth()]}`; };
  $view.innerHTML = `<div class="list">${S.orders.map((o) => {
    const idx = o.flow.indexOf(o.status), cancelled = o.status === 'cancelled';
    return `<div class="ocard"><div class="ohead"><b>#${o.id}</b><small>${date(o.at)} · ${t('items', o.items.reduce((n, i) => n + i.qty, 0))} · ${fmtUsd(o.totals.total)}</small></div>
      <div class="thumbs">${o.items.slice(0, 6).map((i) => `<img src="${esc(i.img || '/assets/img/placeholder.jpg')}" alt="" />`).join('')}</div>
      <div class="timeline">${cancelled ? `<div class="tl now cancel"><i></i>${t('st').cancelled}</div>` :
        o.flow.map((s, k) => `<div class="tl ${k < idx ? 'ok' : k === idx ? 'now ok' : ''}"><i></i>${t('st')[s]}</div>`).join('')}</div></div>`;
  }).join('')}</div>`;
}

/* ------------------------------------------------------------ data */
async function loadProducts() {
  try {
    const r = await fetch('/api/products', { cache: 'no-store' }); const d = await r.json();
    S.products = d.products || []; S.rate = d.rate || 0; S.loaded = true;
    S.cart = S.cart.filter((l) => byId(l.id)); store.set('cart', S.cart);
  } catch { S.loaded = true; toast(t('errNet')); }
  render();
}
render();
loadProducts();
