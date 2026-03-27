-- Добавление колонки out_of_stock в таблицу products
-- Выполнить этот SQL в Supabase SQL Editor

-- Добавляем колонку out_of_stock типа boolean с значением по умолчанию false
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS out_of_stock BOOLEAN DEFAULT false;

-- Создаем индекс для быстрого поиска товаров по статусу наличия
CREATE INDEX IF NOT EXISTS idx_products_out_of_stock 
ON products(out_of_stock);

-- Обновляем существующие товары (опционально - если нужно установить статус для существующих товаров)
-- UPDATE products SET out_of_stock = false WHERE out_of_stock IS NULL;

-- Проверяем что колонка добавлена
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'products' AND column_name = 'out_of_stock';
