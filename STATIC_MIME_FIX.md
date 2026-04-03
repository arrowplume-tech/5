# Исправление ошибок MIME types для статики с /pptx/ префиксом

## Проблема
При использовании Reverse Proxy с префиксом `/pptx/`, запросы к статике (`/pptx/assets/`) получали `index.html` вместо правильных файлов, вызывая ошибки MIME type:
```
Failed to load module script: expected a javascript module script but the server responded with a mime type of "text/html"
```

## Решение
Обновлена конфигурация Express в `server/vite.ts` для правильной обработки статики с префиксом `/pptx/`.

## Архитектура маршрутизации

### Production (за Reverse Proxy с /pptx/)

```
Запрос: flura.top/pptx/
  ↓
Nginx Reverse Proxy (перенаправляет на localhost:5000/pptx/)
  ↓
Express app.use('/pptx', express.static(...))
  ↓
Служит файлы из /dist/public:
  - /pptx/assets/index-*.js → application/javascript
  - /pptx/assets/index-*.css → text/css
  - /pptx/assets/... → правильные MIME types
  - /pptx/* → index.html (SPA fallback)
```

### Development (localhost)

```
Запрос: localhost:5000/
  ↓
Vite dev server (middlewares на / для HMR)
  ↓
Все запросы → index.html (Vite берет на себя роутинг)
```

## Ключевые изменения в `server/vite.ts`

### 1. Production: serveStatic()

```typescript
export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  // Serve static assets with /pptx prefix
  app.use('/pptx', express.static(distPath, {
    // Явно устанавливаем правильные MIME types
    setHeaders: (res, filePath) => {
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

  // Serve index.html for all routes under /pptx (SPA fallback)
  app.use('/pptx/*', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(path.resolve(distPath, "index.html"));
  });

  // Also serve the root /pptx path
  app.use('/pptx', (_req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
```

### 2. Vite Config: base path

```typescript
// vite.config.ts
export default defineConfig({
  base: process.env.NODE_ENV === 'production' ? '/pptx/' : '/',
  // ...
});
```

Это автоматически добавляет `/pptx/` префикс ко всем импортам статики при build:
- `import('./assets/style.css')` → `/pptx/assets/style.css`
- HTML теги: `<script src="/pptx/assets/index-*.js">`

### 3. API paths: conversion-api.ts

```typescript
const apiPath = import.meta.env.MODE === 'production' 
  ? '/pptx/api/convert'  // Production
  : '/api/convert';       // Development
```

## Порядок обработки запросов в Production

1. **Статические файлы**: `/pptx/assets/*`
   - Express `express.static()` находит файл в `/dist/public/assets/`
   - Возвращает с правильным Content-Type (js, css, png, etc.)

2. **Динамические маршруты**: `/pptx/blog`, `/pptx/ru`, etc.
   - Не находятся в `/dist/public/`
   - Fallback: `app.use('/pptx/*', ...)` → отдает index.html
   - React Router берет на себя клиентский роутинг

3. **API запросы**: `/pptx/api/convert`
   - **ВАЖНО**: Express обрабатывает API маршруты ДО serveStatic()
   - Возвращает JSON response

4. **Корневой путь**: `/pptx/`
   - Fallback: `app.use('/pptx', ...)` → отдает index.html
   - React загружается и показывает главную страницу

## Проверка конфигурации

### Development
```bash
npm run dev
# Доступно на http://localhost:5000/
# Assets: http://localhost:5000/assets/*
# Роутинг: React Router обрабатывает /, /ru/, /blog, etc.
```

### Production
```bash
npm run build
NODE_ENV=production npm start
# Доступно на http://localhost:5000/pptx/ (за reverse proxy)
# Assets: http://flura.top/pptx/assets/*
# API: http://flura.top/pptx/api/convert
# Роутинг: React Router обрабатывает /pptx/, /pptx/ru/, /pptx/blog, etc.
```

## Проверка через curl

```bash
# Проверка, что JS получает правильный Content-Type
curl -I http://localhost:5000/pptx/assets/index-*.js
# Должен вернуть:
# Content-Type: application/javascript

# Проверка CSS
curl -I http://localhost:5000/pptx/assets/index-*.css
# Должен вернуть:
# Content-Type: text/css

# Проверка SPA fallback
curl -i http://localhost:5000/pptx/nonexistent-route
# Должен вернуть index.html с Content-Type: text/html

# Проверка API
curl -X POST http://localhost:5000/pptx/api/convert
# Должен вернуть JSON error (так как нет body)
```

## Быстрая диагностика

Если видите ошибку MIME type:
1. ✅ Проверьте, что `npm run build` был запущен
2. ✅ Проверьте, что `/dist/public/` существует
3. ✅ Проверьте Content-Type в заголовках ответа через DevTools → Network
4. ✅ Проверьте консоль браузера на ошибки

## Связанные файлы

- `server/vite.ts` - конфигурация Express для сервирования статики
- `server/index.ts` - точка входа приложения
- `vite.config.ts` - Vite конфигурация (base path)
- `client/src/lib/conversion-api.ts` - API пути для frontend
