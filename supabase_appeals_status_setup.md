# Настройка статусов обращений в Supabase

## Проблема
Обращения не сохраняют статус "обработан" в облаке, из-за чего не переносятся в раздел "Обработанные".

## Решение
Добавить поле `status` в таблицу `contact_forms` для отслеживания статуса обращений.

## Шаг 1: Выполнить SQL в Supabase

Выполнить SQL из файла `supabase_appeals_status.sql`:

```sql
-- Добавляем колонку status типа text с значением по умолчанию 'new'
ALTER TABLE contact_forms 
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'new';

-- Создаем индекс для быстрого поиска обращений по статусу
CREATE INDEX IF NOT EXISTS idx_contact_forms_status 
ON contact_forms(status);

-- Обновляем существующие обращения (опционально)
UPDATE contact_forms SET status = 'new' WHERE status IS NULL;

-- Проверяем что колонка добавлена
SELECT column_name, data_type, is_nullable, column_default 
FROM information_schema.columns 
WHERE table_name = 'contact_forms' AND column_name = 'status';

-- Проверяем данные
SELECT id, appeal_number, name, email, topic, status, created_at 
FROM contact_forms 
ORDER BY created_at DESC 
LIMIT 10;
```

## Шаг 2: Проверка работы

### В админ панели:
1. Открыть раздел "Обращения"
2. Найти новое обращение
3. Изменить статус с "Новые заявки" на "Обработан"
4. Обращение должно исчезнуть из "Новых" и появиться в "Обработанных"

### В Supabase:
```sql
-- Проверить что статусы сохраняются
SELECT id, appeal_number, name, status, created_at 
FROM contact_forms 
WHERE status = 'processed'
ORDER BY created_at DESC;

-- Проверить новые обращения
SELECT id, appeal_number, name, status, created_at 
FROM contact_forms 
WHERE status = 'new' OR status IS NULL
ORDER BY created_at DESC;
```

## Технические детали

### Обновленные файлы:
- `js/supabase-store.js` - функции `listAppeals()` и `updateAppeal()` обновлены для работы с полем `status`
- `admin.html` - логика фильтрации и отображения обращений по статусу

### Логика работы:
1. Новые обращения создаются со статусом `'new'` (по умолчанию)
2. При изменении статуса на "Обработан" в админ панели вызывается `updateAppeal(appealId, { status: 'processed' })`
3. Данные сохраняются в Supabase в таблице `contact_forms`
4. Функция `renderAppeals()` фильтрует обращения по полю `status`
5. Обращения со статусом `'processed'` отображаются в разделе "Обработанные"

### Возможные значения статуса:
- `'new'` - новые обращения (по умолчанию)
- `'processed'` - обработанные обращения
- `null` или отсутствует - также считается новым обращением

## Устранение неполадок

### Если обращения не сохраняют статус:
1. Проверить что SQL выполнен успешно
2. Проверить консоль браузера на ошибки
3. Убедиться что таблица называется `contact_forms` (не `appeals`)
4. Проверить что поле `status` добавлено в таблицу

### Если обращения не фильтруются:
1. Проверить что функция `updateAppealStatus()` вызывается
2. Проверить что `loadAppeals()` вызывается после обновления
3. Проверить что `renderAppeals()` правильно фильтрует по `currentAppealsFilter`

### Проверка в консоли браузера:
```javascript
// Проверить текущие обращения
const appeals = await window.Store.listAppeals();
console.log('Все обращения:', appeals);

// Проверить новые обращения
const newAppeals = appeals.filter(a => !a.status || a.status === 'new');
console.log('Новые обращения:', newAppeals);

// Проверить обработанные обращения
const processedAppeals = appeals.filter(a => a.status === 'processed');
console.log('Обработанные обращения:', processedAppeals);
```
