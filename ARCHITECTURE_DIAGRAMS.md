# Диаграммы и визуализация архитектуры

## 1. Поток запроса в Production

```
┌─────────────────────────────────────────────────────────────┐
│ Браузер пользователя                                         │
│ https://flura.top/pptx/                                      │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTPS запрос
                       ▼
┌─────────────────────────────────────────────────────────────┐
│ Nginx на сервере (flura.top:443)                            │
│                                                              │
│ location /pptx/ {                                           │
│     proxy_pass http://127.0.0.1:5000;                      │
│ }                                                           │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP запрос на localhost:5000
                       ▼
┌─────────────────────────────────────────────────────────────┐
│ Express.js приложение (localhost:5000)                      │
│                                                              │
│ ┌────────────────────────────────────────────────────────┐  │
│ │ 1. Проверка API маршрутов (registerRoutes)             │  │
│ │    /pptx/api/convert → ConversionPipeline             │  │
│ └────────────────────────────────────────────────────────┘  │
│                       │                                      │
│                       ▼ Не найден API маршрут              │
│                                                              │
│ ┌────────────────────────────────────────────────────────┐  │
│ │ 2. Проверка express.static('/pptx')                   │  │
│ │    /pptx/assets/index-*.js                            │  │
│ │    → dist/public/assets/index-*.js                    │  │
│ │    Content-Type: application/javascript               │  │
│ │    ✓ FOUND! 200 OK                                    │  │
│ └────────────────────────────────────────────────────────┘  │
│                                                              │
│                       или                                    │
│                                                              │
│ ┌────────────────────────────────────────────────────────┐  │
│ │ 3. Проверка SPA fallback app.use('/pptx/*')           │  │
│ │    /pptx/blog                                         │  │
│ │    → dist/public/index.html                           │  │
│ │    Content-Type: text/html                            │  │
│ │    ✓ FOUND! 200 OK                                    │  │
│ └────────────────────────────────────────────────────────┘  │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼ Ответ (HTML, JS, CSS, JSON)
┌─────────────────────────────────────────────────────────────┐
│ Браузер получает ответ с правильным Content-Type            │
│                                                              │
│ Если JS: Content-Type: application/javascript  ✓           │
│ Если CSS: Content-Type: text/css  ✓                        │
│ Если HTML: Content-Type: text/html  ✓                      │
│ Если JSON (API): Content-Type: application/json  ✓        │
│                                                              │
│ → Браузер корректно обрабатывает контент                    │
│ → React загружается и отображает приложение                │
└─────────────────────────────────────────────────────────────┘
```

## 2. Сравнение: ДО и ПОСЛЕ

### ДО (НЕПРАВИЛЬНО ❌)
```
/pptx/assets/index-*.js
    │
    ▼
express.static(distPath)
    │
    ▼
Находит файл в dist/public/assets/
    │
    ▼
Возвращает файл БЕЗ явной установки Content-Type
    │
    ▼
Браузер интерпретирует как text/html (по умолчанию) ❌
    │
    ▼
Failed to load module script ❌
```

### ПОСЛЕ (ПРАВИЛЬНО ✅)
```
/pptx/assets/index-*.js
    │
    ▼
express.static('/pptx', distPath, { setHeaders: ... })
    │
    ▼
Находит файл в dist/public/assets/index-*.js
    │
    ▼
Проверяет расширение файла → .js
    │
    ▼
Явно устанавливает Content-Type: application/javascript
    │
    ▼
Возвращает файл с правильным Content-Type ✅
    │
    ▼
Браузер корректно загружает как JavaScript модуль ✅
    │
    ▼
React загружается и приложение работает ✓
```

## 3. Таблица маршрутов

```
┌──────────────────────────┬─────────────┬──────────────────────────┐
│ Запрос                   │ Статус      │ Content-Type             │
├──────────────────────────┼─────────────┼──────────────────────────┤
│ GET /pptx/               │ 200 OK      │ text/html                │
│ GET /pptx/ru/            │ 200 OK      │ text/html                │
│ GET /pptx/blog           │ 200 OK      │ text/html                │
│ GET /pptx/blog/slug      │ 200 OK      │ text/html                │
├──────────────────────────┼─────────────┼──────────────────────────┤
│ GET /pptx/assets/*.js    │ 200 OK      │ application/javascript ✓ │
│ GET /pptx/assets/*.css   │ 200 OK      │ text/css ✓               │
│ GET /pptx/assets/*.svg   │ 200 OK      │ image/svg+xml ✓          │
│ GET /pptx/assets/*.woff2 │ 200 OK      │ font/woff ✓              │
│ GET /pptx/favicon.png    │ 200 OK      │ image/png                │
├──────────────────────────┼─────────────┼──────────────────────────┤
│ POST /pptx/api/convert   │ 200 OK      │ application/json ✓       │
│ GET /pptx/api/test       │ 200 OK      │ application/json ✓       │
└──────────────────────────┴─────────────┴──────────────────────────┘
```

## 4. Иерархия процесса обработки

```
registerRoutes(app)
│
├── POST /api/convert
│   │
│   ├── Validate input
│   ├── Create ConversionPipeline
│   ├── Convert HTML → PPTX
│   └── Return base64 + logs
│
└── GET /api/convert/test
    └── Return { status: "ok" }


serveStatic(app) [Production only]
│
├── app.use('/pptx', express.static(distPath, { setHeaders }))
│   │
│   ├── Статический файл НАЙДЕН?
│   │   │
│   │   ├── .js → Content-Type: application/javascript
│   │   ├── .css → Content-Type: text/css
│   │   ├── .woff → Content-Type: font/woff
│   │   ├── .svg → Content-Type: image/svg+xml
│   │   └── Возврат файла
│   │
│   └── Статический файл НЕ найден? → продолжить дальше
│
├── app.use('/pptx/*', (req, res) => {
│   │   └── Возврат index.html (SPA fallback)
│   │
│   └── React Router берет на себя маршрутизацию
│
└── app.use('/pptx', (req, res) => {
    └── Возврат index.html для корневого пути
```

## 5. Поток данных статики

```
Браузер загружает <script src="/pptx/assets/index-*.js">
                              │
                              ▼
                   Nginx: location /pptx/
                              │
                              ▼
                   proxy_pass http://127.0.0.1:5000
                              │
                              ▼
                   Express получает GET /pptx/assets/index-*.js
                              │
        ┌───────────────────────┴──────────────────────┬──────────────┐
        │                                              │              │
        ▼                                              ▼              ▼
    registerRoutes()              serveStatic()              setupVite()
    Проверяет /api/convert        express.static()         (dev только)
    │                             │
    ▼ Не совпадает                ▼ СОВПАДАЕТ!
    → Проход                      Находит file в
                                  dist/public/assets/
                                  │
                                  ▼
                            setHeaders() вызывается
                            │
                            ├── filePath.endsWith('.js')? YES
                            │
                            ▼
                      Content-Type: application/javascript
                            │
                            ▼
                      Возврат файла (200 OK)
                            │
                            ▼
                      Nginx отправляет ответ
                            │
                            ▼
                      Браузер получает JS с правильным
                      Content-Type: application/javascript ✓
                            │
                            ▼
                      Браузер парсит как JavaScript модуль ✓
                            │
                            ▼
                      React инициализируется ✓
```

## 6. Сравнение Development vs Production

```
┌─────────────────────────┬──────────────────────┬──────────────────────┐
│ Аспект                  │ Development          │ Production           │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Запуск                  │ npm run dev          │ NODE_ENV=production  │
│                         │                      │ npm start            │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Base path               │ /                    │ /pptx/               │
│ (vite.config.ts)        │                      │                      │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Vite middleware         │ ✓ Включен            │ ✗ Отключен          │
│ (HMR, assets)           │ (setupVite)          │                      │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Express static          │ ✗ Отключен           │ ✓ Включен           │
│                         │                      │ (serveStatic)        │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Assets URL              │ /assets/...          │ /pptx/assets/...     │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ API URL                 │ /api/convert         │ /pptx/api/convert    │
│ (conversion-api.ts)     │                      │                      │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ HTML serve              │ На каждый запрос     │ Один раз при build   │
│                         │ трансформируется     │ (из dist/public/)    │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Source maps             │ ✓ Есть               │ ✗ Нет (или отдельно)│
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Hot Module Replace      │ ✓ Работает           │ ✗ Отключено         │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ Размер бандла           │ Больше (dev tools)   │ Меньше (оптимизиров) │
├─────────────────────────┼──────────────────────┼──────────────────────┤
│ MIME types              │ Vite обрабатывает    │ express.static +     │
│                         │                      │ setHeaders()         │
└─────────────────────────┴──────────────────────┴──────────────────────┘
```

## 7. Структура файловой системы

```
dist/
└── public/                         ← Сервируется express.static
    │
    ├── index.html                  ← SPA основной файл
    │   ├── <script src="/pptx/assets/index-*.js">
    │   └── <link href="/pptx/assets/index-*.css">
    │
    ├── assets/                     ← Вся статика
    │   ├── index-BHEhKuKx.js      ← React + App code (432KB)
    │   ├── index-DCPFtITD.css      ← Стили (99KB)
    │   └── ...другие ассеты
    │
    ├── favicon.png
    ├── manifest.json
    ├── robots.txt
    ├── sitemap.xml
    └── ...
```

## 8. Ошибки и их решения

```
┌─────────────────────────────────┬─────────────────────┬──────────────────┐
│ Ошибка в браузере               │ Content-Type        │ Причина          │
├─────────────────────────────────┼─────────────────────┼──────────────────┤
│ Failed to load module script     │ text/html           │ JS как HTML      │
│                                 │                     │ ❌ express не    │
│                                 │                     │ устанавливает    │
├─────────────────────────────────┼─────────────────────┼──────────────────┤
│ Stylesheet not interpreted       │ text/html           │ CSS как HTML     │
│ as CSS MIME type text/html       │                     │ ❌ express не    │
│                                 │                     │ устанавливает    │
├─────────────────────────────────┼─────────────────────┼──────────────────┤
│ Cannot GET /pptx/blog           │ text/html           │ SPA fallback не  │
│ (но это не 404, а ошибка JSON)  │ (JSON error)        │ ❌ конфигурирован│
├─────────────────────────────────┼─────────────────────┼──────────────────┤
│ Cannot POST /pptx/api/convert   │ text/html           │ API не          │
│ (выглядит как HTML ошибка)      │ (HTML 404/500)      │ ❌ обработан    │
└─────────────────────────────────┴─────────────────────┴──────────────────┘
```

## 9. Чек-лист проверки

```
┌─ ПЕРЕД BUILD ─────────────────────────────────────┐
│ □ Код изменен в server/vite.ts                    │
│ □ MIME types правильно установлены                │
│ □ SPA fallback добавлен                           │
└───────────────────────────────────────────────────┘
         ↓
┌─ ПОСЛЕ BUILD ─────────────────────────────────────┐
│ □ dist/public/ существует                        │
│ □ index.html содержит /pptx/ префиксы            │
│ □ assets/ содержит .js и .css файлы              │
│ □ npm run build без ошибок                       │
└───────────────────────────────────────────────────┘
         ↓
┌─ ЛОКАЛЬНОЕ ТЕСТИРОВАНИЕ ─────────────────────────┐
│ □ NODE_ENV=production npm start                  │
│ □ http://localhost:5000/pptx/ открывается       │
│ □ DevTools → Network показывает:                 │
│   □ *.js → application/javascript ✓              │
│   □ *.css → text/css ✓                           │
│   □ index.html → text/html ✓                     │
│ □ React приложение загружается                   │
│ □ Все маршруты работают (/, /ru, /blog)         │
│ □ Конверсия работает (/pptx/api/convert)        │
└───────────────────────────────────────────────────┘
         ↓
┌─ PRODUCTION DEPLOY ───────────────────────────────┐
│ □ Файлы загружены на сервер                      │
│ □ NODE_ENV=production npm start                  │
│ □ Nginx конфигурирована                          │
│ □ https://flura.top/pptx/ открывается           │
│ □ DevTools → Network:                           │
│   □ *.js → application/javascript ✓              │
│   □ *.css → text/css ✓                           │
│ □ Приложение работает правильно                 │
│ □ Конверсия работает через UI                   │
└───────────────────────────────────────────────────┘
```

---

Все диаграммы показывают полный поток обработки запросов и помогают понять, как работает система с /pptx/ префиксом.
