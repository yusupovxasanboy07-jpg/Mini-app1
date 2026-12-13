# Suvoq Pro — Telegram Mini App

Suvoq ishlariga ariza qabul qiluvchi Telegram Mini App. Mijoz xizmatni, maydonni va aloqa
ma'lumotlarini kiritadi, ariza admin Telegramiga bot orqali keladi. Tillar: o'zbek (lotin `uz`, **2026-yilgi yangi alifbo**: ö, ğ, ş, ç — O'RQ-1184), o'zbek (kirill `uzc`) va rus (`ru`).
Ilova Telegram mavzusiga (yorug'/qorong'i) moslashadi. To'lov qismi yo'q.

Egasi dasturchi emas: unga hamma narsani oddiy o'zbek tilida va qadamma-qadam tushuntiring.

## Loyiha ma'lumotlari

- **Vercel loyiha nomi:** `suvoq-pro`
- **Production manzil:** https://suvoq-pro.vercel.app (tasdiqlangan, bot shu manzilga ulangan)
- **Bot:** [@suvoq_pro_bot](https://t.me/suvoq_pro_bot)
- Framework yo'q: statik `index.html` va `assets/`, serverless funksiyalar `api/` ichida (Node 20+, ESM). Bog'liqliklar (`npm install`) talab qilinmaydi.

## Fayllar

| Fayl | Vazifasi |
|---|---|
| `assets/config.js` | **Narxlar, xizmatlar, brend nomi, telefon, hudud.** `SHOW_PRICES` narxlarni ko'rsatadi yoki yashiradi (hozir `false`: egasi aniq narxlarni bilmaydi). Narx o'zgarsa, faqat shu fayl tahrirlanadi. |
| `assets/i18n.js` | Ilovadagi barcha matnlar (uz/uzc/ru). Lotin matni o'zgarsa, kirill (`uzc`) varianti ham yangilanishi kerak; `config.js` dagi nom/tavsiflar ham uchala tilda. |
| `assets/app.js`, `assets/app.css`, `index.html` | Ilovaning interfeysi |
| `api/order.js` | `POST /api/order`: initData'ni HMAC bilan tekshiradi, arizani `ADMIN_CHAT_ID` ga yuboradi, mijozga tasdiq yuboradi |
| `api/bot.js` | Telegram webhook (`/api/bot`): `/start` ga "Usta chaqirish" tugmasi bilan javob beradi |
| `api/_lib/telegram.js` | Bot API yordamchilari, initData tekshiruvi, webhook secret (`BOT_TOKEN` dan hosil qilinadi) |
| `scripts/setup-bot.mjs` | Botga webhook, menyu tugmasi, buyruqlar va tavsifni o'rnatadi |
| `QOLLANMA.md` | Egasi uchun o'zbekcha qo'llanma |

## Muhit o'zgaruvchilari (Vercel → Production)

- `BOT_TOKEN`: @BotFather bergan bot tokeni. **Hech qachon git'ga commit qilinmaydi.**
- `ADMIN_CHAT_ID`: arizalar boradigan Telegram chat ID. **Bir nechta ID vergul bilan** berilishi mumkin (`5075000953,123456789`) — ariza hammasiga boradi. Yangi admin o'z ID'sini botga `/id` yozib biladi. Egasi botga `/start` bosgach, webhook o'rnatilishidan **oldin** `getUpdates` orqali olinadi.
- Diagnostika: `POST /api/order` bo'sh body bilan `500 server not configured` qaytarsa — qiymatlardan biri Production'da yo'q; `401 unauthorized` — hammasi joyida.
- `APP_URL` (ixtiyoriy): ilovaning ommaviy manzili. Berilmasa, so'rov hostidan olinadi.

## Deploy tartibi

**Asosiy usul (hozir ishlatiladi):** Vercel'dagi `suvoq-pro` loyihasi GitHub'dagi `yusupovxasanboy07-jpg/Mini-app1`
repozitoriyga ulangan. **`main` tarmog'iga push qilish production'ga avtomatik deploy qiladi.**
Ish tarmog'ida commit qiling, so'ng egasining ruxsati bilan `main` ga push qiling:

```bash
git push origin HEAD:main
```

Deploy holatini tekshirish: `gh api repos/yusupovxasanboy07-jpg/Mini-app1/commits/main/status` (Vercel statusi).
Bot sozlamalari (webhook, menyu tugmasi) manzil o'zgarmasa qayta o'rnatilmaydi.

### CLI orqali deploy (Vercel tokeni bo'lsa)

`VERCEL_TOKEN` muhitda bo'lishi kerak. Sessiya proksisi `api.vercel.com` uchun network secret orqali tokenni o'zi qo'shsa, `VERCEL_TOKEN` ga istalgan soxta qiymat bersa bo'ladi.
Tarmoq ruxsati kerak bo'lgan hostlar: `api.vercel.com`, `vercel.com`, `api.telegram.org` (cloud muhit nomi: `Mini-app1`).

1. Loyihani bog'lash (faqat birinchi marta):
   ```bash
   npx vercel link --yes --project suvoq-pro --token "$VERCEL_TOKEN"
   ```
2. Muhit o'zgaruvchilarini qo'shish (faqat birinchi marta yoki o'zgarganda):
   ```bash
   printf '%s' "$BOT_TOKEN" | npx vercel env add BOT_TOKEN production --token "$VERCEL_TOKEN"
   printf '%s' "$ADMIN_CHAT_ID" | npx vercel env add ADMIN_CHAT_ID production --token "$VERCEL_TOKEN"
   ```
3. Production'ga deploy:
   ```bash
   npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
   ```
4. Botni ulash (birinchi marta yoki manzil o'zgarganda):
   ```bash
   BOT_TOKEN="$BOT_TOKEN" APP_URL="https://suvoq-pro.vercel.app" node scripts/setup-bot.mjs
   ```
5. Tekshirish: `https://suvoq-pro.vercel.app` ochiladi. `POST /api/order` initData'siz `401` qaytaradi. Botda `/start` bosilganda tugma chiqadi.

## Muqobil deploy (token yo'q bo'lsa)

Egasi Vercel tokenini sessiyaga bera olmadi, shuning uchun birinchi deploy qo'lda qilindi:
`git archive HEAD` dan `suvoq-pro/` papkasi zip qilinadi (CLAUDE.md va QOLLANMA.md'siz) va egasiga yuboriladi.
Egasi papkani vercel.com/new sahifasiga tortib tashlaydi (Framework: Other) hamda `BOT_TOKEN` va `ADMIN_CHAT_ID` ni
Environment Variables'ga qo'yadi. Deploydan keyin bot `scripts/setup-bot.mjs` orqali ulanadi (`api.telegram.org` ochiq).

## Videolar (Instagram Reels / YouTube Shorts)

`video/<nom>/index.html` — 1080x1920 sahifa, `window.render(t)` va `window.DURATION` bilan kadrma-kadr chiziladi.
Render: `node video/render.cjs video/promo1 /tmp/out.mp4 30` (Playwright + ffmpeg, jim audio trek qo'shiladi —
musiqani egasi Instagram/YouTube ichida qo'shadi). Tezkor ko'rib chiqish: `--preview`. `video/` Vercel'ga yuklanmaydi.
Egasi faqat animatsion video xohlaydi (kamera yo'q), til — o'zbekcha (yangi alifbo).

### "Yangi alifbo" — YouTube bolalar seriyasi (3–6 yosh)

`video/alifbo/`: har bir harf uchun bitta uzun video (1920x1080) va bitta Shorts (1080x1920), bir xil sahifadan.
Qahramon — quşça **Bulbuljon**. Ovoz — `uz-UZ-MadinaNeural` (edge-tts, "bolalarbop": pitch ~+25..34Hz, rate ~-4..-14%) —
egasi tanlagan; ovoz iloji boricha tabiiy chiqishi kerak. Musiqa va effektlar `audio.py` da sintez qilinadi (litsenziya muammosi yo'q).
Boshqa multfilm qahramonlari (Masha, Cocomelon va h.k.) ishlatilmaydi.

1. `letters/<kalit>.json` — harf, 3 ta so'z (`pic`), aldovchi harflar, ovoz satrlari (`scene`, `gap`), `short` ro'yxati.
   Yangi so'z rasmi kerak bo'lsa, `index.html` ga chizish funksiyasi qo'shiladi.
2. `python3 video/alifbo/voice.py <kalit>` → `build/<kalit>/{long,short}.{wav,json}` (proksi TLS uchun `/root/.ccr/ca-bundle.crt` ishlatiladi)
3. `python3 video/alifbo/audio.py <kalit>` → `build/<kalit>/{long,short}_mix.wav` (ovoz musiqadan ~14 dB baland bo'lishi kerak)
4. `node video/render.cjs video/alifbo out.mp4 30 --query "k=<kalit>&fmt=long" --audio video/alifbo/build/<kalit>/long_mix.wav --no-fade`
   (Shorts uchun `fmt=short` va `short_mix.wav`). `build/` git'ga kirmaydi.

## Mahalliy sinov

`python3 -m http.server` bilan statik fayllarni ochib, `window.Telegram.WebApp` ni soxta obyekt bilan almashtirib, Playwright orqali tekshirish mumkin. Telegramdan tashqarida ariza yuborilmaydi (`errOutside`).
