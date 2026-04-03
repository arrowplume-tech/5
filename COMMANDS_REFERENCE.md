# 📌 Команды для работы с MIME type исправлением

## 🚀 Быстрые команды

### Build и запуск (production)
```bash
npm run build && NODE_ENV=production npm start
```

### Только build
```bash
npm run build
```

### Development режим
```bash
npm run dev
```

### Проверка конфигурации
```bash
./test-pptx-config.sh
```

### Интерактивное развертывание
```bash
./deploy-pptx.sh
```

---

## 🔍 Диагностика

### 1. Проверить конфигурацию vite
```bash
grep "base:" vite.config.ts
```
Ожидаемый результат:
```
base: process.env.NODE_ENV === 'production' ? '/pptx/' : '/',
```

### 2. Проверить конфигурацию Express
```bash
grep -A 5 "app.use('/pptx'" server/vite.ts
```
Ожидаемый результат:
```
app.use('/pptx', express.static(distPath, {
```

### 3. Проверить API paths
```bash
grep -C 2 "'/pptx/api/convert'" client/src/lib/conversion-api.ts
```

### 4. Проверить структуру dist/
```bash
ls -la dist/public/
ls -la dist/public/assets/
```

### 5. Проверить Content-Type в index.html
```bash
grep -E "src=|href=" dist/public/index.html | grep "/pptx/"
```

---

## 🧪 Тестирование

### Curl тесты (когда приложение запущено)

#### Тест 1: HTML файл
```bash
curl -i http://localhost:5000/pptx/
```
Ожидаемый результат:
```
HTTP/1.1 200 OK
Content-Type: text/html
...
```

#### Тест 2: JS файл
```bash
curl -i http://localhost:5000/pptx/assets/index-*.js | head -10
```
Ожидаемый результат:
```
HTTP/1.1 200 OK
Content-Type: application/javascript
...
```

#### Тест 3: CSS файл
```bash
curl -i http://localhost:5000/pptx/assets/index-*.css | head -10
```
Ожидаемый результат:
```
HTTP/1.1 200 OK
Content-Type: text/css
...
```

#### Тест 4: SPA маршруты
```bash
curl -i http://localhost:5000/pptx/nonexistent-route
```
Ожидаемый результат:
```
HTTP/1.1 200 OK
Content-Type: text/html
...
```

#### Тест 5: Favicon
```bash
curl -i http://localhost:5000/pptx/favicon.png
```
Ожидаемый результат:
```
HTTP/1.1 200 OK
Content-Type: image/png
...
```

---

## 📦 Build команды

### Полная очистка и rebuild
```bash
rm -rf dist/ node_modules/.vite/ && npm run build
```

### Build с режимом production
```bash
NODE_ENV=production npm run build
```

### Build и проверка размера
```bash
npm run build && du -sh dist/public/
```

---

## 🔧 Development команды

### Запуск dev сервера
```bash
npm run dev
```

### Запуск с определенным портом
```bash
npm run dev -- --port 3000
```

### Запуск dev с логированием
```bash
npm run dev 2>&1 | tee dev.log
```

---

## 📊 Мониторинг

### Проверить, что приложение слушает на порту
```bash
lsof -i :5000
```

### Проверить процесс Node
```bash
ps aux | grep node
```

### Проверить открытые порты
```bash
netstat -tulpn | grep 5000
```

### Посмотреть процессы через ss
```bash
ss -tulpn | grep 5000
```

---

## 🧹 Очистка

### Удалить только dist/
```bash
rm -rf dist/
```

### Удалить dist/ и node_modules/.vite/
```bash
rm -rf dist/ node_modules/.vite/
```

### Полная очистка (будьте осторожны!)
```bash
rm -rf dist/ node_modules/
npm install
npm run build
```

### Очистить кэш npm
```bash
npm cache clean --force
```

---

## 📝 Логирование и отладка

### Запуск с verbose логированием
```bash
NODE_ENV=production npm start 2>&1 | tee app.log
```

### Просмотр последних строк лога
```bash
tail -f app.log
```

### Просмотр ошибок в логе
```bash
grep -i error app.log
```

### Просмотр всех запросов
```bash
grep "GET\|POST\|PUT\|DELETE" app.log
```

### Поиск специфичного маршрута
```bash
grep "/pptx/api/convert" app.log
```

---

## 🌐 Nginx команды (на сервере)

### Проверить синтаксис
```bash
sudo nginx -t
```

### Перезагрузить Nginx
```bash
sudo systemctl reload nginx
```

### Перезапустить Nginx
```bash
sudo systemctl restart nginx
```

### Посмотреть статус
```bash
sudo systemctl status nginx
```

### Посмотреть логи ошибок
```bash
sudo tail -f /var/log/nginx/error.log
```

### Посмотреть логи доступа
```bash
sudo tail -f /var/log/nginx/access.log
```

### Перезагрузить aaPanel
```bash
systemctl restart aapanel
```

---

## 🐳 Docker команды (если используется)

### Build Docker image
```bash
docker build -t slideshot:pptx .
```

### Запуск контейнера
```bash
docker run -p 5000:5000 -e NODE_ENV=production slideshot:pptx
```

### Просмотр логов контейнера
```bash
docker logs <container-id>
```

---

## 📋 Полезные одноliner'ы

### Проверить все за раз
```bash
echo "=== Build ===" && npm run build && \
echo "=== Config ===" && ./test-pptx-config.sh && \
echo "=== Ready ===" && echo "To start: NODE_ENV=production npm start"
```

### Build, проверка и запуск
```bash
npm run build && ./test-pptx-config.sh && NODE_ENV=production npm start
```

### Проверить все маршруты
```bash
for path in "" "ru" "blog" "blog/slug" "api/test"; do 
  echo "Testing /pptx/$path"; 
  curl -s -o /dev/null -w "Status: %{http_code}\n" http://localhost:5000/pptx/$path; 
done
```

### Проверить MIME types
```bash
for file in index-*.js index-*.css; do 
  echo "Testing $file"; 
  curl -I http://localhost:5000/pptx/assets/$file 2>/dev/null | grep Content-Type; 
done
```

### Kill процесс на порту 5000
```bash
kill -9 $(lsof -t -i :5000)
```

---

## 🔑 Переменные окружения

### Для production
```bash
export NODE_ENV=production
export PORT=5000
```

### Для development
```bash
export NODE_ENV=development
export PORT=5000
```

### Запуск с переменными в одной строке
```bash
NODE_ENV=production PORT=5000 npm start
```

---

## 📚 Смотрите также

- 📖 `QUICKSTART_MIME_FIX.md` - Быстрый старт
- 📖 `DEPLOYMENT_GUIDE_PPTX_PREFIX.md` - Полная инструкция
- 📖 `NGINX_AAPANEL_CONFIG.md` - Nginx конфигурация
- 📖 `ARCHITECTURE_DIAGRAMS.md` - Диаграммы

---

**Последнее обновление**: 11 февраля 2026
