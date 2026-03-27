-- Проверка структуры таблицы orders
-- Выполните этот SQL для проверки текущей структуры таблицы

-- 1. Показать структуру таблицы orders
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_name = 'orders' 
ORDER BY ordinal_position;

-- 2. Показать индексы таблицы orders
SELECT 
    indexname,
    indexdef
FROM pg_indexes 
WHERE tablename = 'orders';

-- 3. Показать RLS политики
SELECT 
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'orders';

-- 4. Показать триггеры
SELECT 
    trigger_name,
    event_manipulation,
    action_statement
FROM information_schema.triggers 
WHERE event_object_table = 'orders';

-- 5. Проверить количество записей
SELECT COUNT(*) as total_orders FROM orders;

-- 6. Проверить примеры данных (первые 5 записей)
SELECT 
    id,
    order_number,
    user_email,
    user_id,
    status,
    created_at
FROM orders 
ORDER BY created_at DESC 
LIMIT 5;
