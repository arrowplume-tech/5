# 🎯 Исправление MIME types для /pptx/ Reverse Proxy

## 📋 Краткое резюме

Была исправлена проблема, при которой Express обслуживал все файлы под `/pptx/` как `index.html`, что вызывало ошибки MIME type в браузере (особенно для JavaScript файлов).

### Ошибка была:
```
GET /pptx/assets/index-*.js
← 200 OK
← Content-Type: text/html ❌
← Browser: "Failed to load module script: expected a javascript module script"
```

### Теперь:
```
GET /pptx/assets/index-*.js
← 200 OK
← Content-Type: application/javascript ✅
← Browser: "Script loaded successfully"
```

## 🔧 Что было изменено

### Главный файл: `server/vite.ts`

**Функция `serveStatic()` полностью переписана:**

#### ДО:
```typescript
export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");
  
  app.use(express.static(distPath));  // ❌ БЕЗ prefix
  
  app.use("*", (_req, res) => {        // ❌ ALL requests → index.html
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
```

#### ПОСЛЕ:
```typescript
export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  // ✅ Serve static assets with /pptx prefix
  app.use('/pptx', express.static(distPath, {
    setHeaders: (res, filePath) => {
      // ✅ Явно устанавливаем MIME types
      if (filePath.endsWith('.js')) {
        res.setHeader('Content-Type', 'application/javascript');
      } else if (filePath.endsWith('.css')) {
        res.setHeader('Content-Type', 'text/css');
      } else if (filePath.endsWith('.woff') || filePath.endsWith('.woff2')) {
        res.setHeader('Content-Type', 'font/woff');
      } else if (filePath.endsWith('.svg')) {
        res.setHeader('Content-Type', 'image/svg+xml');
      }
    }
  }));

  // ✅ Serve index.html for SPA routes
  app.use('/pptx/*', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(path.resolve(distPath, "index.html"));
  });

  // ✅ Also serve the root /pptx path
  app.use('/pptx', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
```

## 📁 Файловая структура

```
PastedSlideShot2/
├── server/
│   ├── index.ts              (не изменен - точка входа)
│   └── vite.ts              ✅ ИЗМЕНЕН - serveStatic()
│
├── client/
│   └── src/
│       ├── App.tsx           (не изменен - роутинг уже работает)
│       └── lib/
│           └── conversion-api.ts  (не изменен - API paths уже правильные)
│
├── vite.config.ts            (не изменен - base path уже правильный)
│
├── dist/
│   └── public/              (создается при npm run build)
│       ├── index.html
│       ├── assets/
│       │   ├── index-*.js
│       │   └── index-*.css
│       └── ...
│
└── 📄 Новые документы для развертывания:
    ├── MIME_TYPE_FIX_SUMMARY.md          ← Краткое резюме
    ├── QUICKSTART_MIME_FIX.md            ← Быстрый старт
    ├── STATIC_MIME_FIX.md                ← Полное объяснение
    ├── DEPLOYMENT_GUIDE_PPTX_PREFIX.md   ← Инструкция по развертыванию
    ├── NGINX_AAPANEL_CONFIG.md           ← Nginx конфигурация
    ├── ARCHITECTURE_DIAGRAMS.md          ← Диаграммы и визуализация
    ├── test-pptx-config.sh               ← Скрипт проверки
    └── deploy-pptx.sh                    ← Скрипт развертывания
```

## 🚀 Как использовать

### 1. Быстрый старт (3 шага)

```bash
# Шаг 1: Build
npm run build

# Шаг 2: Проверка (опционально)
./test-pptx-config.sh

# Шаг 3: Запуск в production режиме
NODE_ENV=production npm start
```

### 2. Используя deployment скрипт

```bash
# Интерактивный скрипт с выбором режима
./deploy-pptx.sh
```

### 3. Проверка в браузере

- Development: http://localhost:5000/
- Production: http://localhost:5000/pptx/

Затем проверить DevTools → Network → Content-Type для ассетов.

## ✅ Проверочный список

Перед deployment убедитесь:

- [ ] ✅ `npm run build` завершился без ошибок
- [ ] ✅ `dist/public/` содержит `index.html` и `assets/`
- [ ] ✅ `test-pptx-config.sh` показывает все ✓
- [ ] ✅ Локально работает: `NODE_ENV=production npm start`
- [ ] ✅ DevTools → Network показывает:
  - `index.html` → `text/html` ✓
  - `*.js` → `application/javascript` ✓
  - `*.css` → `text/css` ✓
- [ ] ✅ API конверсии работает (если тестировали)
- [ ] ✅ Nginx конфигурирована с /pptx/ location

## 📚 Документация

| Документ | Аудитория | Содержит |
|----------|-----------|----------|
| **QUICKSTART_MIME_FIX.md** | Все | Быстрый старт + FAQ |
| **MIME_TYPE_FIX_SUMMARY.md** | Менеджеры, PM | Краткое резюме |
| **STATIC_MIME_FIX.md** | Разработчики | Технические детали |
| **DEPLOYMENT_GUIDE_PPTX_PREFIX.md** | DevOps | Полная инструкция |
| **NGINX_AAPANEL_CONFIG.md** | DevOps, Admin | Nginx конфигурация |
| **ARCHITECTURE_DIAGRAMS.md** | Все | Диаграммы, визуализация |

## 🔍 Диагностика

Если что-то не работает:

### "Failed to load module script"
```bash
# Проверьте Content-Type через curl
curl -I http://localhost:5000/pptx/assets/index-*.js
# Должен быть: Content-Type: application/javascript
# Если text/html - проверьте server/vite.ts
```

### "Cannot GET /pptx"
```bash
# Проверьте, что index.html существует
ls -la dist/public/index.html
# Если нет - запустите npm run build
```

### Приложение не запускается
```bash
# Проверьте логи
NODE_ENV=production npm start 2>&1 | tail -20
# Смотрите ошибки в консоли
```

### Порт 5000 уже занят
```bash
# Используйте другой порт
PORT=3000 NODE_ENV=production npm start
# Или завершите процесс на 5000
lsof -i :5000
kill -9 <PID>
```

## 🌍 Развертывание на production (flura.top)

### Через aaPanel:

1. **Node.js Приложение**:
   - Главный файл: `dist/index.js`
   - Порт: `5000`
   - Переменная окружения: `NODE_ENV=production`

2. **Nginx Location**:
   ```nginx
   location /pptx/ {
       proxy_pass http://127.0.0.1:5000;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

3. **Проверка**:
   ```bash
   curl -I https://flura.top/pptx/
   # Должен вернуть: 200 OK
   
   curl -I https://flura.top/pptx/assets/index-*.js
   # Должен вернуть: Content-Type: application/javascript
   ```

## 💡 Как это работает

```
Браузер запрашивает: /pptx/assets/index-*.js
                           ↓
                    Nginx reverse proxy
                           ↓
              Express на localhost:5000
                           ↓
            Проверяет: это API запрос?
                  ✗ Нет → продолжить
                           ↓
        Проверяет: файл есть в dist/public/?
                  ✓ Да → serveStatic()
                           ↓
            Проверяет расширение: .js
                           ↓
        Устанавливает: Content-Type: application/javascript
                           ↓
            Отправляет файл с правильным типом
                           ↓
        Браузер получает и парсит как JavaScript ✓
```

## 🎯 Результаты

### ДО исправления
```
❌ JS файлы → Content-Type: text/html
❌ CSS файлы → Content-Type: text/html
❌ Browser: "Failed to load module script"
❌ Application не загружается
```

### ПОСЛЕ исправления
```
✅ JS файлы → Content-Type: application/javascript
✅ CSS файлы → Content-Type: text/css
✅ Browser: "Script loaded successfully"
✅ Application загружается и работает
```

## 📞 Поддержка

Если нужна помощь:

1. Прочитайте **QUICKSTART_MIME_FIX.md**
2. Проверьте **DEPLOYMENT_GUIDE_PPTX_PREFIX.md**
3. Посмотрите **ARCHITECTURE_DIAGRAMS.md**
4. Используйте **test-pptx-config.sh** для проверки

---

**Статус**: ✅ Готово к production развертыванию

**Последнее обновление**: 11 февраля 2026
