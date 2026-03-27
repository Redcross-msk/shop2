## YooKassa

### 1) Тестовый режим
- Возьмите тестовые креды в кабинете YooKassa: `SHOP_ID` и секрет `YK_API_KEY` (начинается с `test_...`).
- В `site/.env.local` подставьте тестовые ключи:
  - `YK_SHOP_ID=...`
  - `YK_API_KEY=test_...`
  - `YK_WEBHOOK_SECRET=...` (секрет для подписи вебхука)
  - `PUBLIC_BASE_URL=https://<ваш_домен>`
- Проверьте оплату тест‑картой (например: Visa `4793 1281 6164 4804`).

### 2) Вебхук
- В кабинете ЮKassa → «Интеграция → HTTP‑уведомления» укажите URL:
  - `https://<домен>/api/yookassa/webhook`
- Требования:
  - Обязательно HTTPS (порт 443/8443), TLS 1.2+
  - Пропишите `YK_WEBHOOK_SECRET` в `site/.env.local`
  - Включите события: `payment.succeeded`, `payment.waiting_for_capture`, `payment.canceled`

### 3) Прод
- Замените ключи на боевые (`live_...`) в `site/.env.local`.
- Убедитесь, что корректно указан `PUBLIC_BASE_URL` (боевой домен).
- Проверьте корректность `vat_code` и, при необходимости, добавьте `tax_system_code`.


### Deploy: Render (Frontend)
- Ensure the frontend Build and Start commands invoke `npm run prepare:env` so `public/runtime-env.js` is generated from public env vars at deploy time.
  - Example Build: `npm run prepare:env && npm run build`
  - Example Start: `npm run prepare:env && npm run start`
  - Required environment variables in Render:
    - `NEXT_PUBLIC_SUPABASE_URL`
    - `NEXT_PUBLIC_SUPABASE_ANON`

