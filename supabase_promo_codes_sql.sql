-- Создание таблицы промокодов
CREATE TABLE IF NOT EXISTS promo_codes (
    id BIGSERIAL PRIMARY KEY,
    code TEXT UNIQUE NOT NULL,
    discount_type TEXT NOT NULL DEFAULT 'percentage',
    value DECIMAL(10,2) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Включение realtime для таблицы promo_codes (если еще не добавлена)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables 
        WHERE pubname = 'supabase_realtime' AND tablename = 'promo_codes'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE promo_codes;
    END IF;
END $$;

-- Создание RLS политик для таблицы promo_codes
DROP POLICY IF EXISTS "Public can view promo codes" ON promo_codes;
CREATE POLICY "Public can view promo codes" ON promo_codes
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can insert promo codes" ON promo_codes;
CREATE POLICY "Public can insert promo codes" ON promo_codes
    FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Public can update promo codes" ON promo_codes;
CREATE POLICY "Public can update promo codes" ON promo_codes
    FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Public can delete promo codes" ON promo_codes;
CREATE POLICY "Public can delete promo codes" ON promo_codes
    FOR DELETE USING (true);

-- Включение RLS для таблицы promo_codes
ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;

-- Создание индекса для быстрого поиска по коду
CREATE INDEX IF NOT EXISTS idx_promo_codes_code ON promo_codes(code);

-- Создание индекса для поиска активных промокодов
CREATE INDEX IF NOT EXISTS idx_promo_codes_active ON promo_codes(start_date, end_date);

-- Функция для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS update_promo_codes_updated_at ON promo_codes;
CREATE TRIGGER update_promo_codes_updated_at
    BEFORE UPDATE ON promo_codes
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
