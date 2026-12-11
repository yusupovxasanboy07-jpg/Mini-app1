# 📘 Suvoq Pro: foydalanish qo'llanmasi

**Ilova manzili:** https://suvoq-pro.vercel.app
**Bot:** https://t.me/suvoq_pro_bot (nomi: "Suvoq ustasi | Xorazm")

---

## Ilova qanday ishlaydi

1. Mijoz botingizni ochadi va **Start** yoki pastdagi **"Usta chaqirish"** tugmasini bosadi.
2. Ilova ochiladi. Mijoz 4 qadamni bosib o'tadi:
   **xizmat turi → maydon (m²) → ism, telefon, manzil, vaqt → tekshirish**.
3. **"Arizani yuborish"** bosilgach, ariza bir zumda **sizning Telegramingizga** bot orqali keladi.
   Xabarda xizmat, maydon, taxminiy narx, mijozning ismi, telefoni, manzili va qulay vaqti bo'ladi.
4. Mijozga ham "Arizangiz qabul qilindi" degan tasdiq boradi.

---

## Botni Mini App'ga ulash (qadamma-qadam)

> ℹ️ Bu sozlamalarni men skript orqali **avtomatik** qilib qo'yaman. Quyidagi qo'llanma kerak bo'lib qolsa, masalan manzil o'zgarsa yoki biror narsa ishlamasa, qo'lda qilish uchun.

### A) Pastki chap burchakdagi menyu tugmasi

1. Telegramda **@BotFather** ni oching.
2. `/mybots` deb yozing va yuboring.
3. Ro'yxatdan **@suvoq_pro_bot** ni bosing.
4. **Bot Settings** tugmasini bosing.
5. **Menu Button** tugmasini bosing.
6. **Configure menu button** (yoki "Edit menu button URL") ni bosing.
7. BotFather manzil so'raydi. Quyidagini yuboring:
   ```
   https://suvoq-pro.vercel.app
   ```
8. Keyin tugma nomini so'raydi. Quyidagini yuboring:
   ```
   Usta chaqirish
   ```
9. ✅ Tayyor! Botingizni oching, yozish maydonining chap tomonida **"Usta chaqirish"** tugmasi paydo bo'ladi.

### B) Bot profilidagi katta "Ochish" (Open) tugmasi (ixtiyoriy, lekin tavsiya qilinadi)

1. **@BotFather** da `/mybots` → **@suvoq_pro_bot** → **Bot Settings** ni bosing.
2. **Configure Mini App** → **Enable Mini App** ni bosing.
3. Manzil so'ralganda `https://suvoq-pro.vercel.app` ni yuboring.
4. ✅ Endi bot profilida ko'k **"Open"** tugmasi chiqadi va botni `t.me/suvoq_pro_bot?startapp` havolasi orqali ham to'g'ridan-to'g'ri ochish mumkin bo'ladi.

### C) Bot rasmi (ixtiyoriy)

1. **@BotFather** → `/mybots` → **@suvoq_pro_bot** → **Edit Bot** → **Edit Botpic** ni bosing.
2. Logotipingiz yoki ish rasmingizni yuboring.

---

## Ilovani tekshirib ko'rish

1. Telefoningizda **t.me/suvoq_pro_bot** ni oching.
2. **Start** ni bosing, keyin **"Usta chaqirish"** tugmasini bosing.
3. Sinov arizasini to'ldirib yuboring.
4. Bir necha soniyada shu botdan sizga **"🧱 Yangi ariza #…"** xabari kelishi kerak.

---

## Narx, nom yoki telefonni o'zgartirish

Kod yozish shart emas. Menga (Claude'ga) shunchaki yozing, masalan:

> "Gipsli suvoq narxini 38 000 so'm qil, telefon raqamni +998 90 123 45 67 deb qo'y, nomini 'Usta Akmal' ga o'zgartir va qayta deploy qil"

Men `assets/config.js` faylini o'zgartiraman va ilovani qayta joylayman. Botdagi tugma o'sha manzilda qolgani uchun hech narsani qayta ulash kerak bo'lmaydi.

---

## Arizalar ikki kishiga kelishi (masalan, botni sotganda)

1. Ikkinchi odam botga `/id` deb yozadi va bot unga ID raqamini yuboradi.
2. Vercel'da **suvoq-pro → Settings → Environment Variables** sahifasini oching va `ADMIN_CHAT_ID` yonidagi **⋯ → Edit** ni bosing.
3. Qiymatni ikkala raqamni vergul bilan ajratib yozing, masalan: `5075000953,123456789`. Keyin **Save** ni bosing.
4. **Deployments** → eng yuqori qatordagi **⋯** → **Redeploy** ni bosing.

Yoki shunchaki menga yangi ID raqamni yuboring, qolganini qilish yo'lini ko'rsataman.

## Muammo bo'lsa

| Belgi | Sabab va yechim |
|---|---|
| Ilova ochiladi, lekin "Yuborishda xatolik" chiqadi | Vercel'dagi `BOT_TOKEN` yoki `ADMIN_CHAT_ID` noto'g'ri. Menga yozing. |
| Ariza menga kelmayapti | Botni bloklamaganingizni tekshiring. Bot bilan chatda **Start** bosilgan bo'lishi kerak. |
| Botda `/start` bosilganda javob yo'q | Webhook o'chib qolgan. Menga "botni qayta ulab ber" deb yozing. |
| Bot tokeni begona odamga tushib qoldi | @BotFather → `/mybots` → bot → **API Token** → **Revoke** ni bosing va yangi tokenni menga yuboring. |
