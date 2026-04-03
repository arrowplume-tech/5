# Развертывание с /pptx/ префиксом - полная инструкция

## ✅ Статус конфигурации

Все компоненты правильно настроены для работы с Reverse Proxy и `/pptx/` префиксом:

- ✅ **vite.config.ts**: `base: '/pptx/'` в production
- ✅ **server/vite.ts**: `app.use('/pptx', express.static())`
- ✅ **dist/public/index.html**: Все ассеты используют `/pptx/` префиксы
- ✅ **conversion-api.ts**: API запросы идут на `/pptx/api/convert`
- ✅ **MIME types**: Правильно настроены для JS, CSS, fonts

## 📋 Файлы, которые были изменены

### 1. server/vite.ts
Обновлена функция `serveStatic()`:
- Добавлен `/pptx` prefix для `express.static()`
- Добавлены правильные MIME types через `setHeaders()`
- Добавлены SPA fallback маршруты для `/pptx/*` и `/pptx`

### 2. vite.config.ts (не требует изменений)
Уже содержит правильную конфигурацию:
```typescript
base: process.env.NODE_ENV === 'production' ? '/pptx/' : '/',
```

### 3. client/src/lib/conversion-api.ts (не требует изменений)
Уже содержит правильные API пути:
```typescript
const apiPath = import.meta.env.MODE === 'production' 
  ? '/pptx/api/convert' 
  : '/api/convert';
```

## 🚀 Инструкции по развертыванию

### Шаг 1: Build приложения

```bash
cd /Users/oleg/Desktop/333/PastedSlideShot2

# Очистить старый build
rm -rf dist/

# Запустить build с production флагом
npm run build

# Результат: папка dist/public/ с готовыми файлами
```

### Шаг 2: Запуск в production режиме (локально)

```bash
# Способ 1: Direct
NODE_ENV=production npm start

# Способ 2: С использованием built-in dev сервера
npm run build && NODE_ENV=production npm start

# Результат: Сервер слушает на http://localhost:5000/pptx/
```

### Шаг 3: Проверка на локальной машине

```bash
# Проверка основного маршрута
curl -i http://localhost:5000/pptx/
# Должен вернуть: 200 OK, Content-Type: text/html

# Проверка JS ассета
curl -i http://localhost:5000/pptx/assets/index-*.js
# Должен вернуть: 200 OK, Content-Type: application/javascript

# Проверка CSS ассета
curl -i http://localhost:5000/pptx/assets/index-*.css
# Должен вернуть: 200 OK, Content-Type: text/css

# Проверка API
curl -i -X POST http://localhost:5000/pptx/api/convert \
  -H "Content-Type: application/json" \
  -d '{"html":"<h1>Test</h1>"}' 2>&1 | head -20

# Ожидаемый результат: JSON ответ или error (если payload не валидный)
```

### Шаг 4: Развертывание на aaPanel

#### Способ 1: Через aaPanel (рекомендуется)

1. **Загрузить файлы на сервер**:
   ```bash
   # На локальной машине - скопировать dist/ на сервер
   scp -r dist/ user@flura.top:/home/wwwroot/pptx/
   scp -r node_modules/ user@flura.top:/home/wwwroot/pptx/
   scp package*.json user@flura.top:/home/wwwroot/pptx/
   scp server/ user@flura.top:/home/wwwroot/pptx/
   ```

2. **На сервере в aaPanel**:
   - Файлы → перейти в `/home/wwwroot/pptx/`
   - Убедиться, что `dist/public/` содержит `index.html` и `assets/`

3. **Конфигурация Node.js приложения в aaPanel**:
   - Приложения → Node.js приложения
   - Добавить новое:
     - Имя: SlideShot
     - Путь: `/home/wwwroot/pptx/`
     - Главный файл: `dist/index.js`
     - Порт: 5000 (внутренний, не открытый)
     - Переменные окружения: `NODE_ENV=production`

4. **Конфигурация Nginx в aaPanel**:
   - Сайты → Выберите сайт `flura.top`
   - Конфигурация Nginx → Добавить location:
   
   ```nginx
   location /pptx/ {
       proxy_pass http://127.0.0.1:5000;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

#### Способ 2: Manual (SSH)

```bash
# SSH на сервер
ssh user@flura.top

# Перейти в папку
cd /home/wwwroot/pptx/

# Останавливаем старое приложение
pm2 stop slideshot || true
pm2 delete slideshot || true

# Копируем новые файлы (если их еще нет)
# scp ... (из Способа 1)

# Установить зависимости (если не установлены)
npm install --production

# Запустить в фоне через pm2
NODE_ENV=production pm2 start dist/index.js --name slideshot

# Убедиться, что приложение запущено
pm2 status
pm2 logs slideshot
```

### Шаг 5: Проверка на production сервере

```bash
# На сервере - локальная проверка
curl -i http://localhost:5000/pptx/
curl -i http://localhost:5000/pptx/assets/index-*.js

# С локальной машины - через reverse proxy
curl -i https://flura.top/pptx/
curl -i https://flura.top/pptx/assets/index-*.js
```

### Шаг 6: Проверка в браузере

1. Откройте https://flura.top/pptx/
2. DevTools → Network tab → Filter by type → XHR/Fetch
3. Проверьте:
   - ✅ `index.html` → 200 OK, type: document
   - ✅ `index-*.js` → 200 OK, type: script (application/javascript)
   - ✅ `index-*.css` → 200 OK, type: stylesheet (text/css)
   - ✅ `/pptx/api/convert` (если нажали Convert) → 200 OK, type: xhr (application/json)

## 🔧 Troubleshooting

### ❌ Ошибка: "Failed to load module script: expected a javascript module script but the server responded with a mime type of "text/html""

**Причина**: JS файл загружается как HTML

**Решение**:
1. Проверьте, что `express.static()` обслуживает из правильной папки:
   ```bash
   ls -la dist/public/assets/
   ```
2. Убедитесь, что `setHeaders()` в server/vite.ts правильно установлен
3. Проверьте Network tab в DevTools - URL должен быть `/pptx/assets/index-*.js`

### ❌ Ошибка: "Cannot GET /pptx"

**Причина**: SPA fallback не срабатывает

**Решение**:
1. Убедитесь, что `app.use('/pptx', ...)` стоит ПОСЛЕ API маршрутов
2. Проверьте, что `index.html` существует в `dist/public/`
3. Проверьте порядок middleware:
   - API маршруты (registerRoutes)
   - express.static для /pptx
   - Fallback для /pptx/*

### ❌ Ошибка: "Conversion failed" при нажатии Convert

**Причина**: API запрос не доходит

**Решение**:
1. Проверьте, что API слушает на `/api/convert` (не `/pptx/api/convert`)
2. Проверьте, что conversion-api.ts правильно формирует путь:
   ```typescript
   const apiPath = import.meta.env.MODE === 'production' 
     ? '/pptx/api/convert' 
     : '/api/convert';
   ```
3. Проверьте Nginx конфигурацию - нужно проксировать ALL запросы на `/pptx/*`

### ❌ Ошибка: "404 Not Found" для статики

**Причина**: express.static() не находит файлы

**Решение**:
1. Проверьте, что build завершен:
   ```bash
   ls -la dist/public/assets/
   ```
2. Убедитесь, что путь в express.static() правильный:
   ```typescript
   app.use('/pptx', express.static(distPath))
   ```
3. Проверьте, что `distPath` разрешается к правильной папке

### ❌ Ошибка: "ENOENT: no such file or directory, open 'dist/public/index.html'"

**Причина**: dist/public/ не существует

**Решение**:
```bash
# Очистить и пересобрать
rm -rf dist/
npm run build

# Проверить результат
ls -la dist/public/
```

## 📊 Мониторинг и логирование

### Проверка логов на продакшене

```bash
# Логи через aaPanel
# Приложения → Node.js → Выберите приложение → Логи

# Или через pm2 (если используется)
pm2 logs slideshot

# Или системные логи
tail -f /var/log/nginx/error.log
tail -f /var/log/nginx/access.log
```

### Проверка статуса приложения

```bash
# Через aaPanel
# Приложения → Статус

# Или через pm2
pm2 status
pm2 describe slideshot

# Или проверить, что процесс слушает на порту 5000
sudo lsof -i :5000
# или
ss -tulpn | grep 5000
```

## 🔐 Безопасность

### Важные настройки для production

1. **Nginx headers** (уже в коде):
   ```nginx
   proxy_set_header Host $host;
   proxy_set_header X-Real-IP $remote_addr;
   proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   proxy_set_header X-Forwarded-Proto $scheme;
   ```

2. **SSL/TLS** (в aaPanel - автоматически через Let's Encrypt):
   - HTTPS включен
   - Redirect HTTP → HTTPS

3. **CORS** - не требуется (API на одном домене)

4. **Rate limiting** (опционально, добавить в Express):
   ```typescript
   const rateLimit = require('express-rate-limit');
   app.use(rateLimit({
     windowMs: 15 * 60 * 1000, // 15 minutes
     max: 100 // limit each IP to 100 requests per windowMs
   }));
   ```

## 📝 Чек-лист перед production

- [ ] `npm run build` завершен без ошибок
- [ ] `dist/public/` содержит `index.html` и `assets/`
- [ ] `dist/public/index.html` содержит `/pptx/` префиксы
- [ ] `server/vite.ts` содержит `app.use('/pptx', express.static())`
- [ ] `vite.config.ts` содержит `base: '/pptx/'` для production
- [ ] `conversion-api.ts` содержит `/pptx/api/convert` для production
- [ ] Nginx reverse proxy настроен: `proxy_pass http://127.0.0.1:5000`
- [ ] PORT=5000 открыт только для локального трафика
- [ ] SSL сертификат установлен и обновляется автоматически
- [ ] DevTools → Network показывает правильные Content-Types
- [ ] Все маршруты работают (/, /ru, /blog, /faq, etc.)
- [ ] API конверсии работает

## 📞 Контакты и поддержка

Если что-то не работает:
1. Проверьте логи (pm2 logs или aaPanel)
2. Используйте curl для тестирования каждого компонента отдельно
3. Проверьте DevTools → Network → Response headers для MIME types
4. Убедитесь, что Nginx правильно перенаправляет запросы

---

**Готово к развертыванию!** 🚀
