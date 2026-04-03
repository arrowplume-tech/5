# Конфигурация Nginx Reverse Proxy для /pptx/

## Пример конфигурации Nginx

```nginx
server {
    listen 80;
    server_name flura.top www.flura.top;

    # Перенаправление HTTP на HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name flura.top www.flura.top;

    ssl_certificate /path/to/certificate.crt;
    ssl_certificate_key /path/to/private.key;

    # Проксирование запросов с /pptx/ на Express сервер на localhost:5000
    location /pptx/ {
        # Wichtig: Переписываем путь но НЕ трогаем prefixe
        # /pptx/assets/... → localhost:5000/pptx/assets/...
        proxy_pass http://127.0.0.1:5000;
        
        # Заголовки для правильной работы Reverse Proxy
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Для WebSockets (если использутся)
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        
        # Таймауты
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Остальные маршруты (если нужны)
    location / {
        # Например, статичные файлы сайта
        root /var/www/html;
        try_files $uri $uri/ =404;
    }
}
```

## Как работает маршрутизация

### Запрос пользователя
```
Пользователь вводит в браузер: https://flura.top/pptx/
```

### Nginx обрабатывает
```
Nginx получает запрос на /pptx/
  ↓
Проверяет location /pptx/
  ↓
proxy_pass http://127.0.0.1:5000
  ↓
Перенаправляет на Express на localhost:5000
  ↓
Отправляет request: GET /pptx/
```

### Express обрабатывает
```
Express получает: GET /pptx/
  ↓
Проверяет app.use('/pptx', express.static(...))
  ↓
Ищет файл /dist/public/index.html
  ↓
Возвращает index.html с Content-Type: text/html
```

### Браузер получает
```
- HTML страница с <script src="/pptx/assets/index-*.js">
  ↓
  Браузер делает новый запрос: /pptx/assets/index-*.js
  ↓
  Nginx перенаправляет на Express
  ↓
  Express находит файл и отдает с Content-Type: application/javascript
```

## Проверка через Nginx

Если используется aaPanel:
1. Откройте aaPanel → Сайты
2. Найдите сайт flura.top
3. Нажмите "Конфигурация Nginx"
4. Убедитесь, что есть location блок для /pptx/

## Важные моменты

### ✅ Правильно
```nginx
location /pptx/ {
    proxy_pass http://127.0.0.1:5000;
}
```
Запрос `/pptx/assets/style.css` → Express получит `/pptx/assets/style.css`

### ❌ Неправильно (если бы использовали подстановку)
```nginx
location /pptx/ {
    proxy_pass http://127.0.0.1:5000/;  # Слеш в конце удаляет /pptx
}
```
Запрос `/pptx/assets/style.css` → Express получит `/assets/style.css`

## Проверка конфигурации

```bash
# Синтаксис Nginx
sudo nginx -t

# Перезагрузка
sudo systemctl reload nginx

# Логи Nginx
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log
```

## Проверка через curl с headers

```bash
# Проверка, что Nginx правильно перенаправляет
curl -i -H "Host: flura.top" http://localhost:5000/pptx/

# Или через https (если SSL настроен)
curl -i https://flura.top/pptx/

# Проверка статики
curl -i https://flura.top/pptx/assets/index-*.js

# Проверка API
curl -i -X POST https://flura.top/pptx/api/convert \
  -H "Content-Type: application/json" \
  -d '{"html":"<h1>Test</h1>"}'
```

## Проверка в браузере DevTools

1. Откройте https://flura.top/pptx/
2. DevTools → Network tab
3. Проверьте запросы:
   - `index.html` → 200 OK, Content-Type: text/html ✅
   - `index-*.js` → 200 OK, Content-Type: application/javascript ✅
   - `index-*.css` → 200 OK, Content-Type: text/css ✅
   - Если видите 404 или Content-Type: text/html для JS/CSS - проблема! ❌

## Частые ошибки и решения

### Ошибка: "Failed to load module script"
**Причина**: JS файл загружается как HTML
**Решение**: 
- Проверьте, что Express правильно отдает файлы из /dist/public/assets/
- Убедитесь, что Content-Type установлен как application/javascript

### Ошибка: CSS не применяется
**Причина**: CSS загружается как HTML или text/plain
**Решение**:
- Убедитесь, что setHeaders() в express.static правильно установлен
- Проверьте Content-Type через DevTools

### Ошибка: Роутинг не работает (404)
**Причина**: SPA fallback не срабатывает
**Решение**:
- Убедитесь, что `app.use('/pptx/*', ...)` стоит после `app.use('/pptx', express.static(...))`
- Проверьте, что index.html существует в /dist/public/

### Ошибка: API не работает (CORS)
**Причина**: API запросы от другого origin
**Решение**: 
- API запросы идут на ту же доменное имя (flura.top), поэтому CORS не нужен
- Если проблемы с разными портами - проверьте, что все за одним Nginx

## Структура распределенных файлов

```
/dist/public/
├── index.html              ← SPA основной файл
├── assets/
│   ├── index-DCPFtITD.css  ←Styles
│   └── index-BHEhKuKx.js   ← Application JS
└── ...other static files
```

Nginx направляет запросы `/pptx/assets/*` → Express находит в `/dist/public/assets/*`

## SSL/TLS настройка (aaPanel)

В aaPanel обычно SSL настраивается автоматически через Let's Encrypt:
1. Сайты → Сайт → SSL
2. Применить Let's Encrypt сертификат
3. Автоматическое обновление включено

После этого Nginx будет:
- Перенаправлять HTTP на HTTPS
- Служить с правильными сертификатами
- Перенаправлять на Express с X-Forwarded-Proto: https
