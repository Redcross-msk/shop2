-- Настройка таблицы orders для правильной синхронизации с пользователями
-- Этот файл нужно выполнить в Supabase SQL Editor

-- 1. Создаем таблицу orders если её нет
CREATE TABLE IF NOT EXISTS orders (
    id BIGSERIAL PRIMARY KEY,
    order_number VARCHAR(50) UNIQUE NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    user_profile JSONB DEFAULT '{}',
    items JSONB DEFAULT '[]',
    subtotal DECIMAL(10,2) DEFAULT 0,
    shipping DECIMAL(10,2) DEFAULT 0,
    discount DECIMAL(10,2) DEFAULT 0,
    total DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'В сборке',
    promo_code VARCHAR(100),
    tracking_number VARCHAR(100),
    tracking_link TEXT,
    tracking_confirmed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Создаем индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_orders_user_email ON orders(user_email);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

-- 3. Создаем RLS (Row Level Security) политики для безопасности
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Политика для чтения: пользователь может видеть только свои заказы
CREATE POLICY "Users can view own orders" ON orders
    FOR SELECT USING (
        user_email = (SELECT email FROM auth.users WHERE id = auth.uid()) OR
        user_id = auth.uid()
    );

-- Политика для создания: пользователь может создавать заказы только для себя
CREATE POLICY "Users can create own orders" ON orders
    FOR INSERT WITH CHECK (
        user_email = (SELECT email FROM auth.users WHERE id = auth.uid()) OR
        user_id = auth.uid()
    );

-- Политика для обновления: только админы могут обновлять заказы
CREATE POLICY "Admins can update orders" ON orders
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM auth.users 
            WHERE id = auth.uid() 
            AND email IN ('admin@example.com', 'v.firman@example.com')
        )
    );

-- 4. Создаем функцию для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- 5. Создаем триггер для автоматического обновления updated_at
CREATE TRIGGER update_orders_updated_at 
    BEFORE UPDATE ON orders 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- 6. Создаем функцию для получения заказов пользователя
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

-- 7. Комментарии для документации
COMMENT ON TABLE orders IS 'Таблица заказов с привязкой к пользователям';
COMMENT ON COLUMN orders.user_email IS 'Email пользователя (основной идентификатор)';
COMMENT ON COLUMN orders.user_id IS 'UUID пользователя из auth.users (опционально)';
COMMENT ON COLUMN orders.user_profile IS 'Профиль пользователя на момент заказа';
COMMENT ON COLUMN orders.items IS 'Товары в заказе в формате JSON';
COMMENT ON COLUMN orders.status IS 'Статус заказа: В сборке, Отправлен, Доставлен, Отменен';
