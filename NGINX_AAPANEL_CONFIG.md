# Nginx конфигурация для aaPanel - /pptx/ location

## Что добавить в aaPanel Nginx конфигурацию

### Путь в aaPanel
Сайты → `flura.top` → Конфигурация Nginx

### Найдите существующие location блоки и добавьте

```nginx
# Reverse Proxy для /pptx/ (SlideShot приложение)
location /pptx/ {
    proxy_pass http://127.0.0.1:5000;
    
    # Важные headers для правильной работы
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    
    # Для WebSockets (если будут нужны)
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    
    # Таймауты (для больших файлов при конверсии)
    proxy_connect_timeout 60s;
    proxy_send_timeout 120s;
    proxy_read_timeout 120s;
    
    # Буфферизация (отключаем для больших ответов)
    proxy_buffering off;
    
    # Размер буфера для headers
    proxy_buffer_size 128k;
    proxy_buffers 4 256k;
}

# Опционально: Кэширование статики (ассеты)
location ~* ^/pptx/assets/.*\.(js|css|png|jpg|gif|svg|woff|woff2|ttf|eot)$ {
    proxy_pass http://127.0.0.1:5000;
    
    # Headers из основного блока
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    
    # Кэширование статики (1 час для dev, 1 недели для prod)
    proxy_cache_valid 200 1h;
    add_header Cache-Control "public, max-age=3600";
    
    # ВАЖНО: ассеты на production обычно не меняются,
    # поэтому можно кэшировать на более длительный период
    # expires 1w;
}
```

## Полная конфигурация (пример всего файла nginx)

```nginx
user www-data;
worker_processes auto;
pid /run/nginx.pid;

include /etc/nginx/modules-enabled/*.conf;

events {
    worker_connections 768;
}

http {
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;
    client_max_body_size 20M;

    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;

    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml text/javascript 
               application/json application/javascript application/xml+rss 
               application/rss+xml font/truetype font/opentype application/vnd.ms-fontobject image/svg+xml;

    # Основной сервер
    server {
        listen 80;
        listen [::]:80;
        server_name flura.top www.flura.top;

        # Редирект на HTTPS
        return 301 https://$server_name$request_uri;
    }

    # HTTPS сервер
    server {
        listen 443 ssl http2;
        listen [::]:443 ssl http2;
        server_name flura.top www.flura.top;

        # SSL сертификаты (Let's Encrypt через aaPanel)
        ssl_certificate /etc/letsencrypt/live/flura.top/fullchain.pem;
        ssl_certificate_key /etc/letsencrypt/live/flura.top/privkey.pem;
        
        # SSL конфигурация
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers HIGH:!aNULL:!MD5;
        ssl_prefer_server_ciphers on;

        # Логи
        access_log /var/www/flura.top/access.log;
        error_log /var/www/flura.top/error.log;

        # Root для остальных файлов (если есть статика)
        root /var/www/flura.top;

        # ================== SLIDESHOT PROXY ==================
        # Reverse Proxy для /pptx/ (SlideShot приложение на порту 5000)
        location /pptx/ {
            proxy_pass http://127.0.0.1:5000;
            
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection "upgrade";
            
            proxy_connect_timeout 60s;
            proxy_send_timeout 120s;
            proxy_read_timeout 120s;
            
            proxy_buffering off;
            proxy_buffer_size 128k;
            proxy_buffers 4 256k;
        }

        # ================== ОСТАЛЬНАЯ СТАТИКА ==================
        # Например, для других разделов сайта
        location / {
            try_files $uri $uri/ =404;
        }
    }
}
```

## Проверка синтаксиса Nginx

После добавления конфигурации:

```bash
# Проверить синтаксис
sudo nginx -t

# Если ошибок нет - перезагрузить
sudo systemctl reload nginx

# Проверить статус
sudo systemctl status nginx

# Посмотреть логи
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log
```

## Тестирование после применения конфигурации

```bash
# На сервере - проверить, что приложение слушает на :5000
sudo ss -tulpn | grep 5000

# Проверить через localhost
curl -i http://localhost:5000/pptx/

# Проверить через домен (с браузера)
# https://flura.top/pptx/

# Проверить через curl с HTTPS
curl -I https://flura.top/pptx/
curl -I https://flura.top/pptx/assets/index-*.js
```

## Мониторинг и диагностика

### Если не работает после применения конфигурации

1. **Проверить, что приложение запущено**:
   ```bash
   ps aux | grep "node"
   pm2 status
   ```

2. **Проверить логи приложения**:
   ```bash
   pm2 logs slideshot
   ```

3. **Проверить Nginx логи**:
   ```bash
   sudo tail -f /var/log/nginx/error.log
   ```

4. **Проверить, что приложение слушает на :5000**:
   ```bash
   sudo lsof -i :5000
   ```

5. **Проверить, что Nginx слушает на :443**:
   ```bash
   sudo lsof -i :443
   ```

### Типичные ошибки

| Ошибка | Причина | Решение |
|--------|---------|---------|
| `502 Bad Gateway` | Приложение не запущено на :5000 | Запустить: `NODE_ENV=production npm start` |
| `504 Gateway Timeout` | Приложение зависло или конверсия долгая | Увеличить таймауты в proxy_*_timeout |
| `Failed to load module script` | Неправильные MIME types | Проверить setHeaders в express.static |
| `404 Not Found` для /pptx/* | SPA fallback не работает | Проверить app.use('/pptx/*', ...) в server/vite.ts |

## Оптимизация для production

### 1. Кэширование статики

Добавить после основного /pptx/ location:

```nginx
# Кэширование статики на 1 неделю
location ~* ^/pptx/assets/.*\.(js|css)$ {
    proxy_pass http://127.0.0.1:5000;
    proxy_set_header Host $host;
    
    # Кэширование
    add_header Cache-Control "public, max-age=604800"; # 1 week
    expires 1w;
}

# Кэширование изображений на 1 месяц
location ~* ^/pptx/assets/.*\.(png|jpg|jpeg|gif|svg|webp)$ {
    proxy_pass http://127.0.0.1:5000;
    proxy_set_header Host $host;
    
    add_header Cache-Control "public, max-age=2592000"; # 1 month
    expires 1M;
}
```

### 2. Gzip сжатие (обычно уже включено)

```nginx
# В http блоке
gzip on;
gzip_types text/plain text/css text/xml text/javascript 
           application/json application/javascript;
gzip_vary on;
gzip_comp_level 6;
```

### 3. Rate limiting (защита от DDoS)

```nginx
# В http блоке
limit_req_zone $binary_remote_addr zone=general:10m rate=10r/s;
limit_req_zone $binary_remote_addr zone=api:10m rate=30r/m;

# В server блоке
limit_req zone=general burst=20;

# Специально для API конверсии (более строгий лимит)
location /pptx/api/convert {
    limit_req zone=api burst=5;
    proxy_pass http://127.0.0.1:5000;
    # ... остальные headers ...
}
```

## Автоматическое обновление SSL сертификата

aaPanel обычно настраивает это автоматически через Let's Encrypt, но проверить можно:

```bash
# Проверить cron job для обновления SSL
sudo crontab -l | grep certbot

# Или
sudo ls -la /etc/letsencrypt/live/flura.top/
```

---

**Готово! Конфигурация применена.** ✅
