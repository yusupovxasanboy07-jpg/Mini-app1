// =====================================================================
//  ILOVA SOZLAMALARI — narxlar, nom, telefon shu yerda o'zgartiriladi.
//  Bu fayl ham ilova (brauzer), ham server (api/order.js) tomonidan o'qiladi.
// =====================================================================

// Narxlarni ilovada ko'rsatish: true — ko'rsatiladi, false — yashiriladi
// (mijozga "narx bepul o'lchovdan keyin aytiladi" deb yoziladi).
export const SHOW_PRICES = false;

export const BRAND = {
  name: 'Suvoq Pro',
  // Telefon raqam (bo'sh qoldirilsa "Qo'ng'iroq qilish" tugmasi ko'rinmaydi)
  phone: '+998 90 719 71 17',
  // Ish hududi
  city: { uz: 'Xorazm va boshqa viloyatlar', uzc: "Хоразм ва бошқа вилоятлар", ru: 'Хорезм и другие регионы' },
  currency: { uz: "so'm", uzc: "сўм", ru: 'сум' },
};

// Xizmatlar ro'yxati. price — 1 m² uchun narx (so'mda).
// id — o'zgartirmang (ichki belgi), qolganini bemalol tahrirlash mumkin.
export const SERVICES = [
  {
    id: 'gypsum',
    icon: 'layers',
    price: 35000,
    name: { uz: 'Gipsli suvoq', uzc: "Гипсли сувоқ", ru: 'Гипсовая штукатурка' },
    desc: {
      uz: 'Xona ichi devor va shiftlar uchun. Tez quriydi, silliq yuza.',
      uzc: "Хона ичи девор ва шифтлар учун. Тез қурийди, силлиқ юза.",
      ru: 'Для стен и потолков внутри помещений. Быстро сохнет, гладкая поверхность.',
    },
  },
  {
    id: 'cement',
    icon: 'brick',
    price: 30000,
    name: { uz: 'Sementli suvoq', uzc: "Цементли сувоқ", ru: 'Цементная штукатурка' },
    desc: {
      uz: "Nam joylar, fasad va yerto'la uchun mustahkam qoplama.",
      uzc: "Нам жойлар, фасад ва ертўла учун мустаҳкам қоплама.",
      ru: 'Прочное покрытие для влажных помещений, фасадов и подвалов.',
    },
  },
  {
    id: 'beacon',
    icon: 'ruler',
    price: 40000,
    name: { uz: 'Mayak bilan tekislash', uzc: "Маяк билан текислаш", ru: 'Штукатурка по маякам' },
    desc: {
      uz: "Ideal tekis devorlar — plitka va oboy uchun eng yaxshi tayyorgarlik.",
      uzc: "Идеал текис деворлар — плитка ва обой учун энг яхши тайёргарлик.",
      ru: 'Идеально ровные стены — лучшая подготовка под плитку и обои.',
    },
  },
  {
    id: 'putty',
    icon: 'spatula',
    price: 20000,
    name: { uz: 'Shpaklyovka', uzc: "Шпаклёвка", ru: 'Шпаклёвка' },
    desc: {
      uz: "Bo'yoq yoki oboy oldidan yuzani mukammal silliqlash.",
      uzc: "Бўёқ ёки обой олдидан юзани мукаммал силлиқлаш.",
      ru: 'Финишное выравнивание перед покраской или обоями.',
    },
  },
  {
    id: 'decor',
    icon: 'sparkle',
    price: 80000,
    name: { uz: 'Dekorativ suvoq', uzc: "Декоратив сувоқ", ru: 'Декоративная штукатурка' },
    desc: {
      uz: 'Venetsiya, travertin, "qobiq" va boshqa bezakli yuzalar.',
      uzc: "Венеция, травертин, \"қобиқ\" ва бошқа безакли юзалар.",
      ru: 'Венецианская, травертин, «короед» и другие фактурные покрытия.',
    },
  },
];

// Maydon chegaralari (m²)
export const AREA = { min: 1, max: 2000, default: 50, quick: [20, 50, 100, 200] };

export const findService = (id) => SERVICES.find((s) => s.id === id);

export const formatMoney = (n) =>
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
