import { BRAND, SERVICES, AREA, SHOW_PRICES, findService, formatMoney } from './config.js';
import { T } from './i18n.js';

/* ------------------------------------------------------------------ */
/*  Telegram integration                                               */
/* ------------------------------------------------------------------ */
const tg = window.Telegram?.WebApp;
const inTG = !!(tg && tg.initData);
const ver = (v) => !!(tg && tg.isVersionAtLeast && tg.isVersionAtLeast(v));
const haptic = {
  tap: () => ver('6.1') && tg.HapticFeedback.selectionChanged(),
  ok: () => ver('6.1') && tg.HapticFeedback.notificationOccurred('success'),
  err: () => ver('6.1') && tg.HapticFeedback.notificationOccurred('error'),
  impact: () => ver('6.1') && tg.HapticFeedback.impactOccurred('light'),
};

function applyTheme() {
  const dark = tg?.colorScheme
    ? tg.colorScheme === 'dark'
    : window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  if (inTG && ver('6.1')) {
    try {
      tg.setHeaderColor('secondary_bg_color');
      tg.setBackgroundColor('secondary_bg_color');
      if (ver('7.10')) tg.setBottomBarColor('secondary_bg_color');
    } catch (_) {}
  }
}

if (tg) {
  tg.ready();
  tg.expand();
  if (ver('7.7')) tg.disableVerticalSwipes();
  tg.onEvent('themeChanged', () => { applyTheme(); syncMainButton(); });
}
applyTheme();

/* ------------------------------------------------------------------ */
/*  State                                                              */
/* ------------------------------------------------------------------ */
const tgUser = tg?.initDataUnsafe?.user;
const LANGS = ['uz', 'uzc', 'ru'];
const savedLang = LANGS.includes(localStorage.getItem('lang')) ? localStorage.getItem('lang') : null;
const state = {
  lang: savedLang || (tgUser?.language_code === 'ru' ? 'ru' : 'uz'),
  screen: 'home',
  dir: 'fwd',
  service: null,
  area: AREA.default,
  unknownArea: false,
  surface: 'wall',
  name: [tgUser?.first_name, tgUser?.last_name].filter(Boolean).join(' '),
  phone: '+998 ',
  address: '',
  when: 'tomorrow',
  time: 'morning',
  comment: '',
  sending: false,
  orderId: null,
  errors: {},
};

const FLOW = ['service', 'area', 'contact', 'review'];
const t = (k, ...a) => {
  const v = T[state.lang][k];
  return typeof v === 'function' ? v(...a) : v ?? k;
};
const L = (obj) => obj?.[state.lang] ?? obj?.uz ?? '';
const cur = () => L(BRAND.currency);
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/* ------------------------------------------------------------------ */
/*  Icons                                                              */
/* ------------------------------------------------------------------ */
const P = {
  layers: '<path d="M12 3 2 8l10 5 10-5-10-5Z"/><path d="m2 13 10 5 10-5"/><path d="m2 17.5 10 5 10-5" opacity=".5"/>',
  brick: '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M2.5 9.3h19M2.5 14.7h19M9 4v5.3M15 9.3v5.4M9 14.7V20"/>',
  ruler: '<path d="M3 17 17 3l4 4L7 21l-4-4Z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
  spatula: '<path d="M4 20 14 10"/><path d="m11 7 6-4 4 4-4 6-6-6Z"/>',
  sparkle: '<path d="M12 3c.6 4.2 2.8 6.4 7 7-4.2.6-6.4 2.8-7 7-.6-4.2-2.8-6.4-7-7 4.2-.6 6.4-2.8 7-7Z"/><path d="M19 15c.3 1.6 1 2.4 2.5 2.7-1.5.3-2.2 1-2.5 2.6-.3-1.5-1-2.3-2.5-2.6 1.5-.3 2.2-1.1 2.5-2.7Z"/>',
  trowel: '<path d="M5 19 15 9l3 3-10 10H5v-3Z" fill="currentColor" stroke="none"/><path d="m15 9 3-3a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3l-3 3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  measure: '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 7v3M11 7v4M15 7v3M19 7v2"/>',
  broom: '<path d="M19 3 11 11"/><path d="M11 11c-3 0-5.5 1.5-6.5 4L3 21l6-1.5c2.5-1 4-3.5 4-6.5l-2-2Z"/>',
  phone: '<path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
  pin: '<path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  tg: '<path d="m21 4-3 16-6-5-3 3v-5l9-8-11 7-4-1.5L21 4Z"/>',
  loader: '<path d="M12 3a9 9 0 1 0 9 9"/>',
};
const icon = (n, s = 20, w = 1.9) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');

function phoneDigits(v) { return String(v).replace(/\D/g, ''); }
function formatPhone(v) {
  let d = phoneDigits(v);
  if (!d.startsWith('998')) d = '998' + d;
  d = d.slice(0, 12);
  if (d.length <= 3) return '+998 ';
  const p = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 8), d.slice(8, 10), d.slice(10, 12)].filter(Boolean);
  return '+' + p.join(' ');
}
const phoneValid = (v) => /^998\d{9}$/.test(phoneDigits(v));

const estimate = () => {
  const s = findService(state.service);
  if (!s || state.unknownArea) return null;
  return s.price * state.area;
};

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3200);
}

/* ------------------------------------------------------------------ */
/*  Navigation & main button                                           */
/* ------------------------------------------------------------------ */
function go(screen, dir = 'fwd') {
  state.screen = screen;
  state.dir = dir;
  state.errors = {};
  render();
  window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
}
function back() {
  haptic.tap();
  const i = FLOW.indexOf(state.screen);
  if (i > 0) go(FLOW[i - 1], 'back');
  else go('home', 'back');
}

function ctaText() {
  if (state.screen === 'home') return t('cta');
  if (state.screen === 'review') return state.sending ? t('sending') : t('send');
  return t('next');
}
function ctaAction() {
  const s = state.screen;
  if (s === 'home') return go('service');
  if (s === 'service') {
    if (!state.service) { haptic.err(); return toast(t('errService')); }
    return go('area');
  }
  if (s === 'area') {
    if (!state.unknownArea && !(state.area >= AREA.min && state.area <= AREA.max)) {
      haptic.err(); return toast(t('errArea'));
    }
    return go('contact');
  }
  if (s === 'contact') return validateContact() && go('review');
  if (s === 'review') return submit();
}

let mbBound = false;
function syncMainButton() {
  const showCta = state.screen !== 'done';
  view.classList.toggle('has-cta', showCta && !inTG);
  const dark = document.documentElement.dataset.theme === 'dark';
  if (inTG) {
    const mb = tg.MainButton;
    if (!mbBound) { mb.onClick(() => { haptic.impact(); ctaAction(); }); mbBound = true; }
    if (showCta) {
      mb.setParams({
        text: ctaText(),
        color: dark ? '#e0814a' : '#c4622d',
        text_color: dark ? '#1a0f08' : '#ffffff',
        is_active: !state.sending,
        is_visible: true,
      });
      state.sending ? mb.showProgress(false) : mb.hideProgress();
    } else mb.hide();

    if (ver('6.1')) {
      state.screen === 'home' || state.screen === 'done' ? tg.BackButton.hide() : tg.BackButton.show();
    }
    if (ver('6.2')) {
      const dirty = ['area', 'contact', 'review'].includes(state.screen);
      dirty ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation();
    }
  } else {
    const bar = $('#ctaBar');
    bar.hidden = !showCta;
    const btn = $('#ctaBtn');
    btn.textContent = ctaText();
    btn.disabled = state.sending;
  }
}
if (inTG && ver('6.1')) tg.BackButton.onClick(back);
$('#ctaBtn').addEventListener('click', ctaAction);

/* ------------------------------------------------------------------ */
/*  Screens                                                            */
/* ------------------------------------------------------------------ */
function topbar() {
  const i = FLOW.indexOf(state.screen);
  const brand = `
    <div class="brand">
      <div class="brand-mark">${icon('trowel', 20)}</div>
      <div style="min-width:0">
        <div class="brand-name">${esc(BRAND.name)}</div>
        ${i >= 0 ? `<div class="step-label">${t('stepOf', i + 1, FLOW.length)}</div>` : `<div class="brand-sub">${esc(L(BRAND.city))}</div>`}
      </div>
    </div>`;
  const lang = `
    <div class="lang" role="group" aria-label="Language">
      <button type="button" data-lang="uz" aria-pressed="${state.lang === 'uz'}">UZ</button>
      <button type="button" data-lang="uzc" aria-pressed="${state.lang === 'uzc'}">ЎЗ</button>
      <button type="button" data-lang="ru" aria-pressed="${state.lang === 'ru'}">RU</button>
    </div>`;
  $('#topbar').innerHTML = brand + (state.screen === 'done' ? '' : lang);
  const prog = $('#progress');
  prog.hidden = i < 0;
  if (i >= 0) $('#progressBar').style.width = `${((i + 1) / FLOW.length) * 100}%`;
}

function homeScreen() {
  const services = SERVICES.map(
    (s) => `
    <div class="row">
      <div class="row-icon">${icon(s.icon)}</div>
      <div class="row-main"><div class="row-title">${esc(L(s.name))}</div>${SHOW_PRICES ? '' : `<div class="row-sub">${esc(L(s.desc))}</div>`}</div>
      ${SHOW_PRICES ? `<div class="price">${formatMoney(s.price)} <small>${cur()} / ${t('perM2')}</small></div>` : ''}
    </div>`
  ).join('');
  return `
    <section class="hero">
      <div class="hero-img">
        <img src="/assets/hero.webp" alt="" width="1024" height="640" decoding="async" fetchpriority="high" />
        <span class="badge">${icon('shield', 14, 2.2)} ${t('heroBadge')}</span>
      </div>
      <h1 class="h1">${esc(t('heroTitle'))}</h1>
      <p>${t('heroText')}</p>
      <div class="features">
        <div class="feature">${icon('measure', 20)}${t('f1')}</div>
        <div class="feature">${icon('shield', 20)}${t('f2')}</div>
        <div class="feature">${icon('broom', 20)}${t('f3')}</div>
      </div>
    </section>

    <div class="section-title">${t('howTitle')}</div>
    <div class="card steps">
      ${[1, 2, 3].map((n) => `
        <div class="step"><div class="step-num">${n}</div>
          <div><b>${t(`how${n}t`)}</b><span>${t(`how${n}d`)}</span></div></div>`).join('')}
    </div>

    <div class="section-title">${t('servicesTitle')}</div>
    <div class="card">${services}</div>
    ${SHOW_PRICES ? '' : `<div class="estimate" style="margin-top:12px">${priceNoteHTML()}</div>`}

    <div class="contact-row">
      <div class="chip-info">${icon('pin', 18)}<span>${esc(L(BRAND.city))}</span></div>
      ${BRAND.phone ? `<a class="chip-info" style="text-decoration:none;flex:0 0 auto;color:var(--accent);font-weight:600" href="tel:${esc(phoneDigits(BRAND.phone) ? '+' + phoneDigits(BRAND.phone) : '')}">${icon('phone', 18)}${t('call')}</a>` : ''}
    </div>`;
}

function serviceScreen() {
  return `
    <h2 class="h2">${t('s1Title')}</h2>
    <p class="lead">${t('s1Sub')}</p>
    <div class="options" role="radiogroup">
      ${SERVICES.map((s) => `
        <button type="button" class="option" role="radio" data-service="${s.id}" aria-checked="${state.service === s.id}">
          <div class="row-icon">${icon(s.icon, 22)}</div>
          <div class="option-main">
            <div class="option-top"><span class="row-title">${esc(L(s.name))}</span></div>
            <div class="option-desc">${esc(L(s.desc))}</div>
            ${SHOW_PRICES ? `<div class="option-price" style="margin-top:6px">${formatMoney(s.price)} ${cur()} / ${t('perM2')}</div>` : ''}
          </div>
          <span class="radio">${icon('check', 14, 3)}</span>
        </button>`).join('')}
    </div>`;
}

function priceNoteHTML() {
  return `
    <div style="display:flex;gap:12px;align-items:flex-start">
      <div class="row-icon">${icon('measure')}</div>
      <div><div class="row-title">${t('priceTitle')}</div><div class="row-sub" style="margin-top:3px">${t('priceNote')}</div></div>
    </div>`;
}

function estimateHTML() {
  if (!SHOW_PRICES) return priceNoteHTML();
  const s = findService(state.service);
  const sum = estimate();
  return `
    <div class="estimate-top">
      <div class="estimate-label">${t('estimate')}</div>
      <div>
        <div class="estimate-sum">${sum == null ? t('byMeasure') : `${formatMoney(sum)} <small>${cur()}</small>`}</div>
        ${sum == null || !s ? '' : `<div class="estimate-calc">${state.area} ${t('perM2')} × ${formatMoney(s.price)}</div>`}
      </div>
    </div>
    <div class="estimate-note">${icon('info', 16)}<span>${t('estimateNote')}</span></div>`;
}

function areaScreen() {
  const surf = [['wall', 'surfWall'], ['ceiling', 'surfCeil'], ['both', 'surfBoth'], ['facade', 'surfFacade']];
  return `
    <h2 class="h2">${t('s2Title')}</h2>
    <p class="lead">${esc(L(findService(state.service)?.name))} · ${t('s2Sub').toLowerCase()}</p>

    <div class="card">
      <div id="areaBlock" class="area-box ${state.unknownArea ? 'dim' : ''}">
        <div class="area-label">${t('areaLabel')}</div>
        <div class="stepper">
          <button type="button" data-step="-5" aria-label="-5">${icon('minus', 22, 2.4)}</button>
          <div class="area-input-wrap">
            <input id="areaInput" class="area-input" type="text" inputmode="numeric" pattern="[0-9]*" value="${state.area}" aria-label="${t('areaLabel')}" />
            <span class="area-unit">${t('perM2')}</span>
          </div>
          <button type="button" data-step="5" aria-label="+5">${icon('plus', 22, 2.4)}</button>
        </div>
        <input id="areaRange" type="range" min="5" max="500" step="5" value="${Math.min(state.area, 500)}" aria-label="${t('areaLabel')}" />
        <div class="chips center">
          ${AREA.quick.map((q) => `<button type="button" class="chip" data-quick="${q}" aria-pressed="${state.area === q}">${q} ${t('perM2')}</button>`).join('')}
        </div>
      </div>
      <div style="border-top:1px solid var(--sep)">
        <button type="button" class="toggle-row" id="unknownToggle">
          <span class="row-main" style="font-size:15px">${t('unknownArea')}</span>
          <span class="switch" role="switch" aria-checked="${state.unknownArea}"></span>
        </button>
      </div>
    </div>

    <div class="section-title">${t('surface')}</div>
    <div class="chips grid2">
      ${surf.map(([v, k]) => `<button type="button" class="chip" data-surface="${v}" aria-pressed="${state.surface === v}">${t(k)}</button>`).join('')}
    </div>

    <div class="estimate" id="estimate">${estimateHTML()}</div>`;
}

function field(id, labelKey, inner, opts = {}) {
  return `
    <div class="field ${state.errors[id] ? 'invalid' : ''}" data-field="${id}">
      <label for="${id}">${t(labelKey)} ${opts.optional ? `<em>${t('optional')}</em>` : ''}</label>
      ${inner}
      <div class="field-err">${state.errors[id] ? t(state.errors[id]) : ''}</div>
    </div>`;
}

function contactScreen() {
  const whenOpts = ['today', 'tomorrow', 'week', 'agree'];
  const timeOpts = ['morning', 'afternoon', 'evening'];
  const canShare = inTG && ver('6.9');
  return `
    <h2 class="h2">${t('s3Title')}</h2>
    <p class="lead">${t('s3Sub')}</p>

    ${field('name', 'name', `<div class="input-icon">${icon('user', 18)}<input class="input" id="name" autocomplete="name" placeholder="${esc(t('namePh'))}" value="${esc(state.name)}" maxlength="60" /></div>`)}
    ${field('phone', 'phone', `<div class="input-icon">${icon('phone', 18)}<input class="input" id="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(state.phone)}" maxlength="17" /></div>`)}
    ${canShare ? `<button type="button" class="btn btn-tg" id="shareContact">${icon('tg', 18)} ${t('sharePhone')}</button>` : ''}
    ${field('address', 'address', `<textarea class="input" id="address" rows="2" placeholder="${esc(t('addressPh'))}" maxlength="300" style="min-height:64px">${esc(state.address)}</textarea>`)}

    <div class="section-title" style="margin-top:8px">${t('when')}</div>
    <div class="chips grid2">
      ${whenOpts.map((w) => `<button type="button" class="chip" data-when="${w}" aria-pressed="${state.when === w}">${t(w)}</button>`).join('')}
    </div>
    <div class="section-title">${t('time')}</div>
    <div class="chips" style="display:grid;grid-template-columns:repeat(3,1fr)">
      ${timeOpts.map((w) => `<button type="button" class="chip" style="text-align:center;border-radius:12px;padding:11px 6px" data-time="${w}" aria-pressed="${state.time === w}">${t(w)}</button>`).join('')}
    </div>

    <div style="height:18px"></div>
    ${field('comment', 'comment', `<textarea class="input" id="comment" rows="3" placeholder="${esc(t('commentPh'))}" maxlength="500">${esc(state.comment)}</textarea>`, { optional: true })}
  `;
}

function reviewScreen() {
  const s = findService(state.service);
  const surfKey = { wall: 'surfWall', ceiling: 'surfCeil', both: 'surfBoth', facade: 'surfFacade' }[state.surface];
  const sum = estimate();
  const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
  return `
    <h2 class="h2">${t('s4Title')}</h2>
    <p class="lead">${t('s4Sub')}</p>

    <div class="card">
      <div class="sum-head"><b>${t('service')}</b><button type="button" data-goto="service">${t('edit')}</button></div>
      ${kv(t('service'), esc(L(s?.name)))}
      ${kv(t('areaLabel'), state.unknownArea ? t('byMeasure') : `${state.area} ${t('perM2')}`)}
      ${kv(t('surface'), t(surfKey))}
    </div>

    <div class="card">
      <div class="sum-head"><b>${t('contact')}</b><button type="button" data-goto="contact">${t('edit')}</button></div>
      ${kv(t('name'), esc(state.name))}
      ${kv(t('phone'), esc(state.phone))}
      ${kv(t('address'), esc(state.address))}
      ${kv(t('when'), `${t(state.when)}, ${t(state.time).toLowerCase()}`)}
      ${state.comment.trim() ? kv(t('comment'), esc(state.comment)) : ''}
    </div>

    ${SHOW_PRICES ? `<div class="card total-card">
      <span class="estimate-label">${t('total')}</span>
      <span class="estimate-sum">${sum == null ? t('byMeasure') : `${formatMoney(sum)} <small>${cur()}</small>`}</span>
    </div>` : `<div class="estimate">${priceNoteHTML()}</div>`}

    <div class="secure">${icon('lock', 14)} ${t('secure')}</div>`;
}

function doneScreen() {
  return `
    <div class="done">
      <div class="done-icon"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div>
      <h2 class="h2">${t('okTitle')}</h2>
      <p class="lead">${t('okText')}</p>
      ${state.orderId ? `<div class="order-id"><span>${t('okNum')}</span><b>#${esc(state.orderId)}</b></div>` : ''}
      <div class="btn-stack">
        ${inTG ? `<button type="button" class="btn btn-primary" id="closeApp">${t('close')}</button>` : ''}
        <button type="button" class="btn btn-ghost" id="newOrder">${t('newOrder')}</button>
      </div>
    </div>`;
}

const SCREENS = { home: homeScreen, service: serviceScreen, area: areaScreen, contact: contactScreen, review: reviewScreen, done: doneScreen };

function render() {
  document.documentElement.lang = { uz: 'uz', uzc: 'uz-Cyrl', ru: 'ru' }[state.lang];
  topbar();
  view.innerHTML = `<div class="screen ${state.dir === 'back' ? 'back' : ''}">${SCREENS[state.screen]()}</div>`;
  syncMainButton();
  fitArea();
}

/* ------------------------------------------------------------------ */
/*  Events (delegated)                                                 */
/* ------------------------------------------------------------------ */
document.addEventListener('click', (e) => {
  const el = e.target.closest('button, [data-goto]');
  if (!el) return;
  const d = el.dataset;

  if (d.lang) {
    if (state.lang === d.lang) return;
    state.lang = d.lang; localStorage.setItem('lang', d.lang); haptic.tap(); state.dir = 'none';
    return render();
  }
  if (d.service) {
    state.service = d.service; haptic.tap();
    document.querySelectorAll('[data-service]').forEach((b) => b.setAttribute('aria-checked', b.dataset.service === d.service));
    return syncMainButton();
  }
  if (d.step) return setArea(state.area + Number(d.step));
  if (d.quick) return setArea(Number(d.quick));
  if (el.id === 'unknownToggle') {
    state.unknownArea = !state.unknownArea; haptic.tap();
    $('#areaBlock').classList.toggle('dim', state.unknownArea);
    el.querySelector('.switch').setAttribute('aria-checked', state.unknownArea);
    return updateEstimate();
  }
  if (d.surface) return pick('surface', d.surface, el);
  if (d.when) return pick('when', d.when, el);
  if (d.time) return pick('time', d.time, el);
  if (d.goto) { haptic.tap(); return go(d.goto, 'back'); }
  if (el.id === 'shareContact') return shareContact();
  if (el.id === 'closeApp') return tg.close();
  if (el.id === 'newOrder') {
    Object.assign(state, { service: null, area: AREA.default, unknownArea: false, comment: '', orderId: null });
    return go('home', 'back');
  }
});

function pick(key, val, el) {
  state[key] = val; haptic.tap();
  el.parentElement.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === el));
}

function setArea(v, from) {
  v = Math.round(Number(v));
  if (!Number.isFinite(v)) v = AREA.min;
  v = Math.max(AREA.min, Math.min(AREA.max, v));
  if (v !== state.area) haptic.tap();
  state.area = v;
  const inp = $('#areaInput');
  if (inp && from !== 'input') inp.value = v;
  fitArea();
  const rng = $('#areaRange');
  if (rng && from !== 'range') rng.value = Math.min(v, 500);
  document.querySelectorAll('[data-quick]').forEach((c) => c.setAttribute('aria-pressed', Number(c.dataset.quick) === v));
  updateEstimate();
}
function fitArea() {
  const inp = $('#areaInput');
  if (inp) inp.style.width = `${Math.max(1, inp.value.length) * 0.62 + 0.2}em`;
}
function updateEstimate() { const el = $('#estimate'); if (el) el.innerHTML = estimateHTML(); }

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'areaRange') return setArea(el.value, 'range');
  if (el.id === 'areaInput') {
    const d = el.value.replace(/\D/g, '').slice(0, 4);
    el.value = d;
    if (d) setArea(d, 'input');
    fitArea();
    return;
  }
  if (el.id === 'phone') {
    el.value = formatPhone(el.value);
    state.phone = el.value;
  } else if (['name', 'address', 'comment'].includes(el.id)) {
    state[el.id] = el.value;
  } else return;
  if (state.errors[el.id]) {
    delete state.errors[el.id];
    el.closest('.field')?.classList.remove('invalid');
  }
});
document.addEventListener('focusout', (e) => {
  if (e.target.id === 'areaInput' && !e.target.value) setArea(AREA.min);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); }
});

function validateContact() {
  const err = {};
  if (state.name.trim().length < 2) err.name = 'errName';
  if (!phoneValid(state.phone)) err.phone = 'errPhone';
  if (state.address.trim().length < 3) err.address = 'errAddress';
  state.errors = err;
  const keys = Object.keys(err);
  if (!keys.length) return true;
  haptic.err();
  document.querySelectorAll('[data-field]').forEach((f) => {
    const k = f.dataset.field;
    f.classList.toggle('invalid', !!err[k]);
    f.querySelector('.field-err').textContent = err[k] ? t(err[k]) : '';
  });
  document.querySelector(`[data-field="${keys[0]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return false;
}

function shareContact() {
  haptic.tap();
  tg.requestContact((ok, res) => {
    if (!ok) return;
    const num = res?.responseUnsafe?.contact?.phone_number;
    if (num) {
      state.phone = formatPhone(num);
      const inp = $('#phone');
      if (inp) inp.value = state.phone;
      delete state.errors.phone;
      inp?.closest('.field')?.classList.remove('invalid');
      haptic.ok();
    }
  });
}

/* ------------------------------------------------------------------ */
/*  Submit                                                             */
/* ------------------------------------------------------------------ */
async function submit() {
  if (state.sending) return;
  if (!inTG) { haptic.err(); return toast(t('errOutside')); }
  state.sending = true; syncMainButton();
  try {
    const r = await fetch('/api/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        initData: tg.initData,
        lang: state.lang,
        service: state.service,
        area: state.unknownArea ? null : state.area,
        surface: state.surface,
        name: state.name.trim(),
        phone: '+' + phoneDigits(state.phone),
        address: state.address.trim(),
        when: state.when,
        time: state.time,
        comment: state.comment.trim(),
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.ok) throw new Error(data.error || 'send failed');
    state.orderId = data.id;
    state.sending = false;
    haptic.ok();
    go('done');
  } catch (err) {
    console.error(err);
    state.sending = false; syncMainButton();
    haptic.err(); toast(t('errSend'));
  }
}

render();
