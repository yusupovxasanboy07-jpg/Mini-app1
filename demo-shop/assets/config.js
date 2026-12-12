// =====================================================================
//  DO'KON SOZLAMALARI — shop settings (used by the Mini App AND the API)
//  Yangi mijoz uchun odatda faqat shu fayl o'zgartiriladi.
// =====================================================================

export const SHOP = {
  name: 'DEMO SHOP',
  tagline: { uz: 'Zamonaviy kiyimlar — tayyor va zakazga', ru: 'Стильная одежда — в наличии и под заказ' },
  manager: 'demo_manager', // Telegram username for questions (without @)
};

// Kargo: 1 kg uchun narx (AQSh dollarida). Zakazga olinadigan kiyimlarga qo'shiladi.
export const CARGO_PER_KG = 10;

// Dollar kursi (so'mda). Admin botda /kurs 12900 deb yangilaydi; bu — boshlang'ich qiymat.
export const DEFAULT_RATE = 12800;

// Zakazga olinadigan kiyimlar uchun oldindan to'lov (foizda).
export const PREPAY_PERCENT = 100;

// Tayyor kiyimlarni yetkazib berish muddati (kunda) — ko'rsatish uchun.
export const STOCK_DAYS = '1–3';

// Qaytarish va almashtirish yo'q (do'kon qoidasi). true bo'lsa, mijoz rozilik belgisini qo'yadi.
export const NO_RETURNS = true;

export const CATEGORIES = [
  { id: 'jacket', uz: 'Kurtkalar', ru: 'Куртки' },
  { id: 'hoodie', uz: 'Hudilar', ru: 'Худи' },
  { id: 'tshirt', uz: 'Futbolkalar', ru: 'Футболки' },
  { id: 'pants', uz: 'Şimlar', ru: 'Брюки' },
  { id: 'shoes', uz: 'Poyabzal', ru: 'Обувь' },
  { id: 'acc', uz: 'Aksessuarlar', ru: 'Аксессуары' },
];

export const SIZE_PRESETS = {
  clothes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  shoes: ['38', '39', '40', '41', '42', '43', '44', '45'],
};

export const REGIONS = [
  'Toşkent şahri', 'Toşkent viloyati', 'Andijon', 'Buxoro', 'Farğona', 'Jizzax', 'Xorazm',
  'Namangan', 'Navoiy', 'Qaşqadaryo', 'Qoraqalpoğiston', 'Samarqand', 'Sirdaryo', 'Surxondaryo',
];

// Buyurtma holatlari. `order` — faqat zakaz kiyimlari bo'lgan buyurtmalarda ko'rinadi.
export const STATUSES = [
  { id: 'new', icon: '🆕', uz: 'Qabul qilindi', ru: 'Принят' },
  { id: 'paid', icon: '💳', uz: 'Tölandi', ru: 'Оплачен' },
  { id: 'shipped', icon: '✈️', uz: 'Xitoydan jönatildi', ru: 'Отправлен из Китая', order: true },
  { id: 'arrived', icon: '📦', uz: 'Özbekistonga keldi', ru: 'Прибыл в Узбекистан', order: true },
  { id: 'delivering', icon: '🚚', uz: 'Yetkazilmoqda', ru: 'Доставляется' },
  { id: 'done', icon: '✅', uz: 'Yetkazildi', ru: 'Доставлен' },
];
export const CANCELLED = { id: 'cancelled', icon: '❌', uz: 'Bekor qilindi', ru: 'Отменён' };

// ---------------------------------------------------------------------
//  Price helpers (shared). Prices are kept in USD; so'm is derived.
// ---------------------------------------------------------------------
export const round2 = (n) => Math.round(n * 100) / 100;

/** cargo in USD for one unit */
export const cargoOf = (p) => (p.type === 'order' ? round2((Number(p.weight) || 0) * CARGO_PER_KG) : 0);

/** total in USD for one unit (price + cargo) */
export const unitTotal = (p) => round2(Number(p.price) + cargoOf(p));

/** USD -> so'm, rounded to 1000 */
export const toSum = (usd, rate) => Math.round((usd * rate) / 1000) * 1000;

export const fmtUsd = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
export const fmtSum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** sums a cart: [{p, qty}] -> breakdown */
export function cartTotals(lines, rate) {
  let goods = 0, cargo = 0, prepay = 0;
  for (const { p, qty } of lines) {
    goods += p.price * qty;
    cargo += cargoOf(p) * qty;
    if (p.type === 'order') prepay += unitTotal(p) * qty * (PREPAY_PERCENT / 100);
  }
  goods = round2(goods); cargo = round2(cargo); prepay = round2(prepay);
  const total = round2(goods + cargo);
  return { goods, cargo, total, prepay, totalSum: toSum(total, rate), prepaySum: toSum(prepay, rate) };
}
