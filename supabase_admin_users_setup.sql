-- Настройка пользователей для админ панели в Supabase
-- Выполнить эти команды в Supabase SQL Editor или через Auth API

-- ВАЖНО: Сначала выполнить supabase_products_out_of_stock.sql для добавления колонки out_of_stock

-- 1. Создание пользователей через Supabase Auth API (выполнить в консоли браузера или через API):

-- Для пользователя marketing@center-kino.ru:
-- curl -X POST 'https://your-project.supabase.co/auth/v1/signup' \
--   -H 'apikey: YOUR_ANON_KEY' \
--   -H 'Content-Type: application/json' \
--   -d '{
--     "email": "marketing@center-kino.ru",
--     "password": "ВАШ_ПАРОЛЬ_ДЛЯ_MARKETING"
--   }'

-- Для пользователя vladimir_firman2@mail.ru:
-- curl -X POST 'https://your-project.supabase.co/auth/v1/signup' \
--   -H 'apikey: YOUR_ANON_KEY' \
--   -H 'Content-Type: application/json' \
--   -d '{
--     "email": "vladimir_firman2@mail.ru",
--     "password": "ВАШ_ПАРОЛЬ_ДЛЯ_VLADIMIR"
--   }'

-- 2. Альтернативно, можно создать пользователей через Supabase Dashboard:
-- - Перейти в Authentication > Users
-- - Нажать "Add User"
-- - Ввести email и пароль для каждого пользователя

-- 3. Проверка что пользователи созданы:
SELECT id, email, created_at, last_sign_in_at 
FROM auth.users 
WHERE email IN ('marketing@center-kino.ru', 'vladimir_firman2@mail.ru');

-- 4. Проверка что колонка out_of_stock добавлена:
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'products' AND column_name = 'out_of_stock';

-- 5. Тестовый запрос для проверки работы:
SELECT id, name, out_of_stock FROM products LIMIT 5;
