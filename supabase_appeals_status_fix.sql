-- Исправление таблицы обращений для правильного хранения статусов
-- Создаем таблицу для обращений с правильными полями

-- Сначала проверим, есть ли уже таблица contact_forms
CREATE TABLE IF NOT EXISTS public.contact_forms (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(255),
    surname VARCHAR(255),
    email VARCHAR(255) NOT NULL,
    topic VARCHAR(255),
    message TEXT,
    status VARCHAR(50) DEFAULT 'new',
    appeal_number VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Добавляем недостающие колонки если их нет
ALTER TABLE public.contact_forms 
ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'new';

ALTER TABLE public.contact_forms 
ADD COLUMN IF NOT EXISTS appeal_number VARCHAR(100);

ALTER TABLE public.contact_forms 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- Создаем функцию для автоматического обновления updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Создаем триггер для автоматического обновления updated_at
DROP TRIGGER IF EXISTS update_contact_forms_updated_at ON public.contact_forms;
CREATE TRIGGER update_contact_forms_updated_at
    BEFORE UPDATE ON public.contact_forms
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Создаем индексы для быстрого поиска
CREATE INDEX IF NOT EXISTS idx_contact_forms_status ON public.contact_forms(status);
CREATE INDEX IF NOT EXISTS idx_contact_forms_created_at ON public.contact_forms(created_at);
CREATE INDEX IF NOT EXISTS idx_contact_forms_email ON public.contact_forms(email);

-- Настраиваем RLS (Row Level Security) если нужно
ALTER TABLE public.contact_forms ENABLE ROW LEVEL SECURITY;

-- Удаляем существующие политики если есть
DROP POLICY IF EXISTS "Enable read access for all users" ON public.contact_forms;
DROP POLICY IF EXISTS "Enable insert access for all users" ON public.contact_forms;
DROP POLICY IF EXISTS "Enable update access for all users" ON public.contact_forms;
DROP POLICY IF EXISTS "Enable delete access for all users" ON public.contact_forms;

-- Создаем политику для чтения (можно настроить под свои нужды)
CREATE POLICY "Enable read access for all users" ON public.contact_forms
    FOR SELECT USING (true);

-- Создаем политику для записи (можно настроить под свои нужды)
CREATE POLICY "Enable insert access for all users" ON public.contact_forms
    FOR INSERT WITH CHECK (true);

-- Создаем политику для обновления (можно настроить под свои нужды)
CREATE POLICY "Enable update access for all users" ON public.contact_forms
    FOR UPDATE USING (true);

-- Создаем политику для удаления (можно настроить под свои нужды)
CREATE POLICY "Enable delete access for all users" ON public.contact_forms
    FOR DELETE USING (true);

-- Обновляем существующие записи без статуса
UPDATE public.contact_forms 
SET status = 'new' 
WHERE status IS NULL OR status = '';

-- Комментарии к таблице
COMMENT ON TABLE public.contact_forms IS 'Таблица для хранения обращений пользователей';
COMMENT ON COLUMN public.contact_forms.status IS 'Статус обращения: new, processed';
COMMENT ON COLUMN public.contact_forms.appeal_number IS 'Номер обращения для отображения';
