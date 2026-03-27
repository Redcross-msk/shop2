-- Добавление поля status в таблицу appeals для отслеживания статуса обращений
-- Выполнить этот SQL в Supabase SQL Editor

-- Добавляем колонку status типа text с значением по умолчанию 'new'
ALTER TABLE appeals 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'new';

-- Создаем индекс для быстрого поиска обращений по статусу
CREATE INDEX IF NOT EXISTS idx_appeals_status 
ON appeals(status);

-- Обновляем существующие обращения (опционально - если нужно установить статус для существующих)
UPDATE appeals SET status = 'new' WHERE status IS NULL;

-- Проверяем что колонка добавлена
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'appeals' AND column_name = 'status';

-- Проверяем данные
SELECT id, appeal_number, name, email, topic, status, created_at 
FROM appeals 
ORDER BY created_at DESC 
LIMIT 10;
