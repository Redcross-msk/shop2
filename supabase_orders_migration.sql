-- Миграция существующей таблицы orders для добавления недостающих колонок
-- Этот файл нужно выполнить в Supabase SQL Editor

-- 1. Добавляем недостающие колонки в существующую таблицу orders
ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS user_profile JSONB DEFAULT '{}';

ALTER TABLE orders 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 2. Создаем индексы если их нет
CREATE INDEX IF NOT EXISTS idx_orders_user_email ON orders(user_email);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- 3. Включаем RLS если не включен
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- 4. Удаляем старые политики если они есть (чтобы избежать конфликтов)
DROP POLICY IF EXISTS "Users can view own orders" ON orders;
DROP POLICY IF EXISTS "Users can create own orders" ON orders;
DROP POLICY IF EXISTS "Admins can update orders" ON orders;

-- 5. Создаем новые RLS политики
CREATE POLICY "Users can view own orders" ON orders
    FOR SELECT USING (
        user_email = (SELECT email FROM auth.users WHERE id = auth.uid()) OR
        user_id = auth.uid()
    );

CREATE POLICY "Users can create own orders" ON orders
    FOR INSERT WITH CHECK (
        user_email = (SELECT email FROM auth.users WHERE id = auth.uid()) OR
        user_id = auth.uid()
    );

CREATE POLICY "Admins can update orders" ON orders
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM auth.users 
            WHERE id = auth.uid() 
            AND email IN ('admin@example.com', 'v.firman@example.com')
        )
    );

-- 6. Создаем функцию для автоматического обновления updated_at если её нет
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 7. Создаем триггер для автоматического обновления updated_at если его нет
DROP TRIGGER IF EXISTS update_orders_updated_at ON orders;
CREATE TRIGGER update_orders_updated_at 
    BEFORE UPDATE ON orders 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- 8. Создаем функцию для получения заказов пользователя если её нет
CREATE OR REPLACE FUNCTION get_user_orders(user_email_param VARCHAR)
RETURNS TABLE (
    id BIGINT,
    order_number VARCHAR,
    user_email VARCHAR,
    user_id UUID,
    user_profile JSONB,
    items JSONB,
    subtotal DECIMAL,
    shipping DECIMAL,
    discount DECIMAL,
    total DECIMAL,
    status VARCHAR,
    promo_code VARCHAR,
    tracking_number VARCHAR,
    tracking_link TEXT,
    tracking_confirmed BOOLEAN,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        o.id,
        o.order_number,
        o.user_email,
        o.user_id,
        o.user_profile,
        o.items,
        o.subtotal,
        o.shipping,
        o.discount,
        o.total,
        o.status,
        o.promo_code,
        o.tracking_number,
        o.tracking_link,
        o.tracking_confirmed,
        o.created_at,
        o.updated_at
    FROM orders o
    WHERE o.user_email = user_email_param
    ORDER BY o.created_at DESC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 9. Обновляем существующие записи (если нужно)
-- Устанавливаем user_id для существующих заказов на основе user_email
UPDATE orders 
SET user_id = (
    SELECT id FROM auth.users 
    WHERE email = orders.user_email
)
WHERE user_id IS NULL AND user_email IS NOT NULL;

-- 10. Комментарии для документации
COMMENT ON TABLE orders IS 'Таблица заказов с привязкой к пользователям';
COMMENT ON COLUMN orders.user_email IS 'Email пользователя (основной идентификатор)';
COMMENT ON COLUMN orders.user_id IS 'UUID пользователя из auth.users (опционально)';
COMMENT ON COLUMN orders.user_profile IS 'Профиль пользователя на момент заказа';
COMMENT ON COLUMN orders.items IS 'Товары в заказе в формате JSON';
COMMENT ON COLUMN orders.status IS 'Статус заказа: В сборке, Отправлен, Доставлен, Отменен';
