╔═══════════════════════════════════════════════════════════════════════════╗
║       MULTI-LANGUAGE DEPLOYMENT GUIDE (Ubuntu 24.04 + aaPanel)            ║
║              SlideShot PPTX Service with /pptx/ Base Path                  ║
╚═══════════════════════════════════════════════════════════════════════════╝

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 АРХИТЕКТУРА СЕРВЕРА

```
┌─────────────────────────────────────────────────────────────┐
│ flura.top (Основной домен - nginx reverse proxy)            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────────┐    ┌──────────────────────┐       │
│  │ /                    │    │ /pptx/               │       │
│  │ /ru/                 │    │ /pptx/ru/            │       │
│  │ (PHP/Static)         │    │ (Node.js)            │       │
│  │ /www/wwwroot/main_hub│    │ /www/wwwroot/pptx    │       │
│  │ flura.top            │    │ → localhost:5000     │       │
│  └──────────────────────┘    └──────────────────────┘       │
│                                   ↑                         │
│                                   │ Reverse Proxy           │
│                                   ↓                         │
│  ┌────────────────────────────────────────────────────┐     │
│  │ Express API Server (Internal Port 5000)            │     │
│  │ • /api/convert                                     │     │
│  │ • Playwright + PPTX Generation                     │     │
│  │ • Yandex.Metrika Analytics                         │     │
│  └────────────────────────────────────────────────────┘     │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🚀 ДОСТУПНЫЕ URL ПО ЯЗЫКАМ

English:
  ├─ flura.top/pptx/              → Главная страница редактора
  ├─ flura.top/pptx/blog          → Блог (англ)
  ├─ flura.top/pptx/blog/[slug]   → Статья блога (англ)
  └─ flura.top/pptx/faq           → FAQ (англ)

Russian (Русский):
  ├─ flura.top/pptx/ru/           → Главная страница редактора (русский)
  ├─ flura.top/pptx/ru/blog       → Блог (русский)
  ├─ flura.top/pptx/ru/blog/[slug]→ Статья блога (русский)
  └─ flura.top/pptx/ru/faq        → FAQ (русский)

Local Development:
  ├─ http://localhost:5000/       → English
  └─ http://localhost:5000/ru/    → Russian

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚙️ КЛЮЧЕВЫЕ ИЗМЕНЕНИЯ В КОДЕ

1. VITE CONFIG (vite.config.ts)
   ├─ base: process.env.NODE_ENV === 'production' ? '/pptx/' : '/'
   └─ Автоматически приставляет /pptx/ к статик файлам в продакшене

2. LANGUAGE CONTEXT (client/src/contexts/LanguageContext.tsx)
   ├─ Автоматическое определение языка по URL (/ru)
   ├─ useLanguage() хук для доступа к текущему языку
   └─ Обновление при изменении маршрута

3. TRANSLATIONS (client/src/lib/translations.ts)
   ├─ Полный словарь переводов en/ru
   ├─ Все UI элементы переведены
   └─ Легко расширяемо для новых языков

4. APP ROUTING (client/src/App.tsx)
   ├─ English routes: / /blog /blog/:slug /faq
   ├─ Russian routes: /ru /ru/blog /ru/blog/:slug /ru/faq
   └─ LanguageProvider обёртка для всего приложения

5. HEADER COMPONENT (client/src/components/Header.tsx)
   ├─ Динамические ссылки навигации (/ или /ru/)
   ├─ Переведённые шаблоны редактора
   ├─ Правильные пути для каждого языка
   └─ useLanguage() для доступа к переводам

6. FLOATING HELP BUTTON (client/src/components/FloatingHelpButton.tsx)
   ├─ Автоматические ссылки на правильный язык
   ├─ getPath() помощник для генерации путей
   └─ Полностью переведён

7. API REQUESTS (client/src/lib/conversion-api.ts)
   ├─ /api/convert (локально)
   ├─ /pptx/api/convert (продакшене через reverse proxy)
   └─ Автоматический выбор пути через import.meta.env.MODE

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📦 ИНСТРУКЦИИ ПО РАЗВЕРТЫВАНИЮ

1. ПОДГОТОВКА НА СЕРВЕРЕ

   # Убедитесь что aaPanel установлена и настроена
   # SSH в сервер Ubuntu 24.04
   
   ssh root@YOUR_SERVER_IP
   
   # Перейдите в папку сервиса
   cd /www/wwwroot/pptx
   
   # Установите зависимости (если еще не установлены)
   npm install

2. СБОРКА ДЛЯ PRODUCTION

   # Локально (на вашем компьютере):
   npm run build
   
   # Это создаст:
   # ├─ dist/public/    (статик файлы с base path /pptx/)
   # └─ dist/index.js   (Express сервер)

3. РАЗВЕРТЫВАНИЕ НА СЕРВЕР

   # После сборки скопируйте dist на сервер:
   scp -r dist/* root@YOUR_SERVER_IP:/www/wwwroot/pptx/dist/
   
   # Или используйте Git:
   cd /www/wwwroot/pptx
   git pull origin main
   npm install
   npm run build

4. ЗАПУСК СЕРВИСА

   # Способ 1: Вручную (для тестирования)
   npm start
   
   # Способ 2: PM2 (для production)
   pm2 start dist/index.js --name pptx-service
   pm2 save
   pm2 startup
   
   # Способ 3: systemd (рекомендуется)
   # Смотрите раздел SYSTEMD SETUP ниже

5. НАСТРОЙКА REVERSE PROXY В AAPANEL

   # В aaPanel → Your Site → Reverse Proxy Settings
   
   Добавьте:
   ├─ Path: /pptx/
   ├─ Target: http://127.0.0.1:5000/
   ├─ Scheme: http
   └─ Timeout: 60s (важно для Playwright!)

6. ПРОВЕРКА РАБОТЫ

   # Проверьте что всё работает:
   
   # English версия:
   curl https://flura.top/pptx/
   
   # Russian версия:
   curl https://flura.top/pptx/ru/
   
   # API endpoint:
   curl -X POST https://flura.top/pptx/api/convert \
     -H "Content-Type: application/json" \
     -d '{"html":"<h1>Test</h1>"}'

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔧 SYSTEMD SETUP (Рекомендуется для Production)

1. Создайте файл сервиса:
   
   sudo nano /etc/systemd/system/pptx-service.service

2. Добавьте содержимое:

   [Unit]
   Description=SlideShot PPTX Service
   After=network.target
   
   [Service]
   Type=simple
   User=www-data
   WorkingDirectory=/www/wwwroot/pptx
   ExecStart=/usr/bin/node /www/wwwroot/pptx/dist/index.js
   Restart=always
   RestartSec=10s
   Environment="NODE_ENV=production"
   Environment="PLAYWRIGHT_BROWSERS_PATH=/var/cache/playwright"
   Environment="HOME=/tmp"
   Environment="XDG_RUNTIME_DIR=/tmp"
   StandardOutput=journal
   StandardError=journal
   
   [Install]
   WantedBy=multi-user.target

3. Включите сервис:
   
   sudo systemctl daemon-reload
   sudo systemctl enable pptx-service
   sudo systemctl start pptx-service
   
   # Проверьте статус:
   sudo systemctl status pptx-service
   
   # Смотрите логи:
   sudo journalctl -u pptx-service -f

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🐛 PLAYWRIGHT ISSUES & FIXES

Проблема 1: "Chromium не запускается"
  Решение: Уже интегрировано в server code
  └─ Используйте --no-sandbox и --disable-dev-shm-usage флаги

Проблема 2: "Недостаточно памяти"
  Решение:
  ├─ Включите --disable-dev-shm-usage
  ├─ Используйте --single-process (с осторожностью!)
  └─ Установите подкачку (swap)

Проблема 3: "Timeout при конвертации больших HTML"
  Решение:
  ├─ Увеличьте timeout в reverse proxy (60s+)
  ├─ Оптимизируйте HTML размер
  └─ Добавьте pooling Chromium инстансов

Команда для проверки Playwright:
   npm run verify-playwright

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 ПЕРЕМЕННЫЕ ОКРУЖЕНИЯ

NODE_ENV
  ├─ development  → base path / (локально)
  └─ production   → base path /pptx/ (сервер)

PLAYWRIGHT_BROWSERS_PATH
  └─ /var/cache/playwright (на сервере)

HOME & XDG_RUNTIME_DIR
  └─ /tmp (для Playwright в Docker/restricted envs)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ ЛОКАЛЬНОЕ РАЗВЕРТЫВАНИЕ

1. Запустите dev сервер:
   npm run dev
   
   Это запустит:
   ├─ Vite dev server на port 5173 (фронтенд)
   ├─ Express на port 5000 (API)
   └─ Оба будут доступны на http://localhost:5000

2. Откройте браузер:
   ├─ http://localhost:5000/       → English
   └─ http://localhost:5000/ru/    → Russian

3. Протестируйте функциональность:
   ├─ Выберите шаблон
   ├─ Редактируйте HTML
   ├─ Нажимите "Convert to PPTX"
   ├─ Скачайте файл

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🔍 DEBUGGING

# Проверка что Vite правильно обрабатывает base path
1. Откройте DevTools (F12)
2. Networks tab
3. Проверьте что CSS/JS загружаются с /pptx/ префиксом (в prod)

# Проверка языкового переключения
1. Откройте http://localhost:5000/
2. Проверьте что текст на английском
3. Откройте http://localhost:5000/ru/
4. Проверьте что текст на русском

# Проверка API
curl -X POST http://localhost:5000/api/convert \
  -H "Content-Type: application/json" \
  -d '{"html":"<h1>Test</h1>"}'

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🎉 ГОТОВО!

✅ Base path /pptx/ настроен
✅ Multi-language поддержка (English + Russian)
✅ Автоматическое определение языка по URL
✅ API requests корректно маршрутизируются
✅ Статик файлы с правильными путями
✅ Playground Playwright лучше интегрирована
✅ Reverse proxy настроена

Теперь ваш сервис готов к полноценному развертыванию на production! 🚀

╔═══════════════════════════════════════════════════════════════════════════╗
║                    🌍 MULTI-LANGUAGE READY                               ║
║              English (/) + Russian (/ru/) Support                         ║
║           Base Path /pptx/ for aaPanel Architecture                       ║
╚═══════════════════════════════════════════════════════════════════════════╝
